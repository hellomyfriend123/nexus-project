package com.nexus.app.integration.auction;

import com.nexus.auction.enums.BidStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PublicAuctionBidResponse(
        UUID id,
        UUID auctionId,
        UUID bidderId,
        String bidderName,
        BigDecimal amount,
        BidStatus status,
        Instant placedAt,
        boolean highestBid
) {
}
