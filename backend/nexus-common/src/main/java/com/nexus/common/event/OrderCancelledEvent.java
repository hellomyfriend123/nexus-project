package com.nexus.common.event;

import java.util.UUID;

public record OrderCancelledEvent(UUID buyerId, UUID sellerId, UUID orderId, String orderNumber) implements DomainEvent {
    @Override public String eventId() { return "OrderCancelled"; }
    @Override public UUID operatorId() { return buyerId; }
    @Override public String message() { return "Đơn hàng " + orderNumber + " đã bị huỷ"; }
}
