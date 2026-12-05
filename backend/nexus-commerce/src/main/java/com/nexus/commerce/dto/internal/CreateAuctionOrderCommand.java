package com.nexus.commerce.dto.internal;

import java.math.BigDecimal;
import java.util.UUID;

/** Internal command used by the application integration layer to create a winner's order. */
public record CreateAuctionOrderCommand(
        UUID auctionId,
        UUID buyerId,
        UUID sellerId,
        UUID productId,
        String productName,
        BigDecimal finalPrice,
        String shippingAddress,
        String receiverName,
        String receiverPhone,
        UUID skuId, String skuCode
) {
}
