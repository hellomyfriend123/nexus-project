package com.nexus.common.event;

import java.math.BigDecimal;
import java.util.UUID;

public record BidPlacedEvent(UUID auctionId, UUID bidderId, UUID previousHighestBidderId, BigDecimal amount) implements DomainEvent {
    @Override public String eventId() { return "BidPlaced"; }
    @Override public UUID operatorId() { return bidderId; }
    @Override public String message() { return "Đặt giá " + amount.toPlainString() + " cho phiên đấu giá " + auctionId; }
}
