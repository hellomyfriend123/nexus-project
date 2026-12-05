package com.nexus.integration.auction;

import com.nexus.auction.entity.Auction;
import com.nexus.auction.entity.AuctionSettlement;
import com.nexus.auction.enums.AuctionStatus;
import com.nexus.auction.enums.SettlementStatus;
import com.nexus.auction.repository.AuctionRepository;
import com.nexus.auction.repository.AuctionSettlementRepository;
import com.nexus.auction.service.AuctionSettlementService;
import com.nexus.catalog.dto.common.ProductResponse;
import com.nexus.catalog.enums.ProductStatus;
import com.nexus.catalog.service.ProductService;
import com.nexus.commerce.dto.internal.CreateAuctionOrderCommand;
import com.nexus.commerce.service.AuctionOrderService;
import com.nexus.common.exception.BusinessException;
import com.nexus.fulfillment.dto.common.ShipmentResponse;
import com.nexus.fulfillment.enums.ShipmentStatus;
import com.nexus.fulfillment.service.ShipmentService;
import com.nexus.user.dto.buyer.ShippingRecipientResponse;
import com.nexus.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuctionFulfillmentProcessorTest {

    @Mock
    private AuctionRepository auctionRepository;

    @Mock
    private AuctionSettlementRepository settlementRepository;

    @Mock
    private AuctionSettlementService settlementService;

    @Mock
    private AuctionOrderService auctionOrderService;

    @Mock
    private ShipmentService shipmentService;

    @Mock
    private ProductService productService;

    @Mock
    private UserService userService;

    @InjectMocks
    private AuctionFulfillmentProcessor processor;

    @Test
    void processCreatesOrderAndShipmentForAuctionWinner() {
        UUID settlementId = UUID.randomUUID();
        UUID auctionId = UUID.randomUUID();
        UUID winnerId = UUID.randomUUID();
        UUID sellerId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();
        UUID shipmentId = UUID.randomUUID();
        AuctionSettlement settlement = settlement(settlementId, auctionId, winnerId);
        when(settlementRepository.findById(settlementId)).thenReturn(Optional.of(settlement));
        when(auctionRepository.findById(auctionId)).thenReturn(Optional.of(auction(auctionId, sellerId, productId)));
        when(userService.getShippingRecipient(winnerId)).thenReturn(
                new ShippingRecipientResponse(winnerId, "Buyer Name", "buyer", "0900000000", "Hà Nội"));
        when(productService.getById(productId)).thenReturn(new ProductResponse(
                productId, "Product name", null, BigDecimal.TEN, ProductStatus.ACTIVE, sellerId,
                null, null, null, java.util.List.of(), null, null));
        when(auctionOrderService.create(any(CreateAuctionOrderCommand.class))).thenReturn(orderId);
        when(shipmentService.createForAuction(auctionId, orderId, sellerId)).thenReturn(
                new ShipmentResponse(shipmentId, orderId, sellerId, null, "TRK-001",
                        ShipmentStatus.PENDING, null, null));

        processor.process(settlementId);

        verify(auctionOrderService).create(any(CreateAuctionOrderCommand.class));
        verify(shipmentService).createForAuction(auctionId, orderId, sellerId);
        verify(settlementService).markFulfillmentCreated(settlementId, orderId, shipmentId);
    }

    @Test
    void processDefersUntilWinnerHasShippingAddress() {
        UUID settlementId = UUID.randomUUID();
        UUID auctionId = UUID.randomUUID();
        UUID winnerId = UUID.randomUUID();
        UUID sellerId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        when(settlementRepository.findById(settlementId))
                .thenReturn(Optional.of(settlement(settlementId, auctionId, winnerId)));
        when(auctionRepository.findById(auctionId)).thenReturn(Optional.of(auction(auctionId, sellerId, productId)));
        when(userService.getShippingRecipient(winnerId)).thenReturn(
                new ShippingRecipientResponse(winnerId, "Buyer Name", "buyer", null, null));

        assertThatThrownBy(() -> processor.process(settlementId))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("địa chỉ giao hàng");

        verify(auctionOrderService, never()).create(any());
        verify(shipmentService, never()).createForAuction(any(), any(), any());
    }

    private AuctionSettlement settlement(UUID id, UUID auctionId, UUID winnerId) {
        AuctionSettlement settlement = AuctionSettlement.builder()
                .auctionId(auctionId)
                .winnerId(winnerId)
                .finalPrice(new BigDecimal("250.00"))
                .status(SettlementStatus.WON)
                .build();
        settlement.setId(id);
        return settlement;
    }

    private Auction auction(UUID id, UUID sellerId, UUID productId) {
        Auction auction = Auction.builder()
                .sellerId(sellerId)
                .productId(productId)
                .startingPrice(BigDecimal.TEN)
                .currentPrice(new BigDecimal("250.00"))
                .startTime(java.time.Instant.parse("2026-01-01T00:00:00Z"))
                .endTime(java.time.Instant.parse("2026-01-02T00:00:00Z"))
                .status(AuctionStatus.ENDED)
                .build();
        auction.setId(id);
        return auction;
    }
}
