package com.nexus.integration.auction;

import com.nexus.auction.entity.Auction;
import com.nexus.auction.entity.AuctionSettlement;
import com.nexus.auction.enums.SettlementStatus;
import com.nexus.auction.repository.AuctionRepository;
import com.nexus.auction.repository.AuctionSettlementRepository;
import com.nexus.auction.service.AuctionSettlementService;
import com.nexus.catalog.dto.common.ProductResponse;
import com.nexus.catalog.service.ProductService;
import com.nexus.commerce.dto.internal.CreateAuctionOrderCommand;
import com.nexus.commerce.service.AuctionOrderService;
import com.nexus.common.exception.BusinessException;
import com.nexus.common.exception.ResourceNotFoundException;
import com.nexus.fulfillment.service.ShipmentService;
import com.nexus.user.dto.buyer.ShippingRecipientResponse;
import com.nexus.user.service.UserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/** Bridges auction settlement with commerce, user, catalog, and fulfillment modules. */
@Service
public class AuctionFulfillmentProcessor {

    private final AuctionRepository auctionRepository;
    private final AuctionSettlementRepository settlementRepository;
    private final AuctionSettlementService settlementService;
    private final AuctionOrderService auctionOrderService;
    private final ShipmentService shipmentService;
    private final ProductService productService;
    private final UserService userService;
    private final com.nexus.fulfillment.service.AuctionStockService stock;

    public AuctionFulfillmentProcessor(
            AuctionRepository auctionRepository,
            AuctionSettlementRepository settlementRepository,
            AuctionSettlementService settlementService,
            AuctionOrderService auctionOrderService,
            ShipmentService shipmentService,
            ProductService productService,
            UserService userService, com.nexus.fulfillment.service.AuctionStockService stock) {
        this.stock = stock;
        this.auctionRepository = auctionRepository;
        this.settlementRepository = settlementRepository;
        this.settlementService = settlementService;
        this.auctionOrderService = auctionOrderService;
        this.shipmentService = shipmentService;
        this.productService = productService;
        this.userService = userService;
    }

    @Transactional
    public void process(UUID settlementId) {
        AuctionSettlement settlement = settlementRepository.findById(settlementId)
                .orElseThrow(() -> new BusinessException("Không tìm thấy settlement " + settlementId));
        if (settlement.getStatus() != SettlementStatus.WON
                || settlement.getWinnerId() == null
                || settlement.getShipmentId() != null) {
            return;
        }

        Auction auction = auctionRepository.findById(settlement.getAuctionId())
                .orElseThrow(() -> new BusinessException(
                        "Không tìm thấy phiên đấu giá " + settlement.getAuctionId()));
        ShippingRecipientResponse recipient = userService.getShippingRecipient(settlement.getWinnerId());
        if (recipient.address() == null || recipient.address().isBlank()) {
            throw new BusinessException(
                    "Buyer " + settlement.getWinnerId()
                            + " chưa cập nhật địa chỉ giao hàng; đơn đấu giá sẽ được thử lại sau");
        }

        UUID orderId = auctionOrderService.create(new CreateAuctionOrderCommand(
                auction.getId(),
                settlement.getWinnerId(),
                auction.getSellerId(),
                auction.getProductId(),
                resolveProductName(auction.getProductId()),
                settlement.getFinalPrice(),
                recipient.address(),
                resolveReceiverName(recipient),
                recipient.phone(), auction.getSkuId(), auction.getSkuCodeSnapshot()));
        stock.consume(auction.getId());
        var shipment = shipmentService.createForAuction(auction.getId(), orderId, auction.getSellerId());
        settlementService.markFulfillmentCreated(settlement.getId(), orderId, shipment.id());
    }

    private String resolveProductName(UUID productId) {
        try {
            ProductResponse product = productService.getById(productId);
            return product.name();
        } catch (ResourceNotFoundException ex) {
            return "Sản phẩm đấu giá " + productId;
        }
    }

    private String resolveReceiverName(ShippingRecipientResponse recipient) {
        if (recipient.fullName() != null && !recipient.fullName().isBlank()) {
            return recipient.fullName();
        }
        return recipient.username();
    }
}
