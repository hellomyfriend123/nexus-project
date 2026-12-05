package com.nexus.auction.service.impl;

import com.nexus.auction.entity.Auction;
import com.nexus.auction.entity.AuctionSettlement;
import com.nexus.auction.entity.Bid;
import com.nexus.auction.enums.AuctionStatus;
import com.nexus.auction.enums.BidStatus;
import com.nexus.auction.enums.SettlementStatus;
import com.nexus.auction.repository.AuctionRepository;
import com.nexus.auction.repository.AuctionSettlementRepository;
import com.nexus.auction.repository.BidRepository;
import com.nexus.auction.service.AuctionSettlementService;
import com.nexus.common.event.SystemEvent;
import com.nexus.common.exception.BusinessException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
/**
 * Cài đặt {@link AuctionSettlementService} — FR-35 (chốt người thắng sau khi
 * FR-34 đóng phiên).
 *
 * <p>
 * Idempotent: nếu phiên đã có settlement thì bỏ qua, nên scheduler chạy lặp lại
 * vẫn an toàn.
 * </p>
 */
@Slf4j
@Service
public class AuctionSettlementServiceImpl implements AuctionSettlementService {

    private final com.nexus.auction.service.AuctionStockPort stock;
    private final AuctionRepository auctionRepository;
    private final BidRepository bidRepository;
    private final AuctionSettlementRepository settlementRepository;
    private final ApplicationEventPublisher eventPublisher;

    public AuctionSettlementServiceImpl(AuctionRepository auctionRepository, BidRepository bidRepository,
            AuctionSettlementRepository settlementRepository, ApplicationEventPublisher eventPublisher, com.nexus.auction.service.AuctionStockPort stock) {
        this.stock = stock;
        this.auctionRepository = auctionRepository;
        this.bidRepository = bidRepository;
        this.settlementRepository = settlementRepository;
        this.eventPublisher = eventPublisher;
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Optional<AuctionSettlement> settle(UUID auctionId) {
        try {
            AuctionSettlement settlement = finalizeAuction(auctionId);
            if (settlement == null) {
                return Optional.empty();
            }
            log.info("FR-35: phiên {} đã chốt — settlement {} status {} winner {} finalPrice {}",
                    auctionId, settlement.getId(), settlement.getStatus(),
                    settlement.getWinnerId(), settlement.getFinalPrice());
            return Optional.of(settlement);
        } catch (RuntimeException ex) {
            // Cô lập lỗi từng phiên: một phiên hỏng không được làm dừng cả lượt chạy
            // scheduler.
            org.springframework.transaction.interceptor.TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            log.error("FR-35: không chốt được phiên {}", auctionId, ex);
            return Optional.empty();
        }
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public AuctionSettlement finalizeAuction(UUID auctionId) {
        // Idempotent: phiên đã có kết quả chốt thì không xử lý lại.
        if (settlementRepository.existsByAuctionId(auctionId)) {
            log.debug("FR-35: phiên {} đã có settlement, bỏ qua", auctionId);
            return null;
        }

        Auction auction = auctionRepository.findById(auctionId).orElse(null);
        if (auction == null) {
            log.warn("FR-35: không tìm thấy phiên {} để chốt", auctionId);
            return null;
        }
        if (auction.getStatus() != AuctionStatus.ENDED) {
            throw new BusinessException("Chỉ chốt được phiên đấu giá ở trạng thái ENDED");
        }

        // FR-35: winner = bid ACCEPTED có amount lớn nhất.
        Bid winningBid = bidRepository
                .findTopByAuctionIdAndStatusOrderByAmountDesc(auctionId, BidStatus.ACCEPTED)
                .orElse(null);

        AuctionSettlement.AuctionSettlementBuilder builder = AuctionSettlement.builder()
                .auctionId(auctionId)
                .settledAt(Instant.now())
                .orderId(null);

        if (winningBid == null) {
            stock.release(auctionId);
            // Không có bid ACCEPTED nào → phiên không có người thắng.
            builder.status(SettlementStatus.NO_BIDS)
                    .winnerId(null)
                    .finalPrice(null);
        } else {
            builder.status(SettlementStatus.WON)
                    .winnerId(winningBid.getBidderId())
                    .finalPrice(winningBid.getAmount());
        }

        AuctionSettlement settlement = settlementRepository.save(builder.build());
        if (settlement.getStatus() == SettlementStatus.WON) {
            eventPublisher.publishEvent(SystemEvent.of("AuctionWon", null, "Phiên đấu giá đã xác định người thắng",
                    Map.of("auctionId", auctionId, "winnerId", settlement.getWinnerId(),
                            "finalPrice", settlement.getFinalPrice().toPlainString())));
        }
        eventPublisher.publishEvent(SystemEvent.of("AuctionSettled", null, "Kết quả phiên đấu giá đã được chốt",
                Map.of("auctionId", auctionId, "status", settlement.getStatus().name())));
        return settlement;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AuctionSettlement> findWonSettlementsPendingFulfillment() {
        return settlementRepository.findAllByStatusAndWinnerIdIsNotNullAndShipmentIdIsNullOrderBySettledAtAsc(
                SettlementStatus.WON);
    }

    @Override
    @Transactional
    public void markFulfillmentCreated(UUID settlementId, UUID orderId, UUID shipmentId) {
        AuctionSettlement settlement = settlementRepository.findById(settlementId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy kết quả chốt đấu giá " + settlementId));
        if (settlement.getStatus() != SettlementStatus.WON || settlement.getWinnerId() == null) {
            throw new BusinessException("Chỉ settlement WON mới được liên kết đơn hàng và vận đơn");
        }
        settlement.setOrderId(orderId);
        settlement.setShipmentId(shipmentId);
        settlementRepository.save(settlement);
    }
}
