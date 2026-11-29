package com.nexus.common.event;

import java.math.BigDecimal;
import java.util.UUID;

public record BidPlacedEvent(
        UUID auctionId,
        UUID bidderId,
        UUID previousHighestBidderId,
        BigDecimal amount) {
}
