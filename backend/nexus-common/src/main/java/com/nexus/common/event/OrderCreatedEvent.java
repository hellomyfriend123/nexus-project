package com.nexus.common.event;

import java.util.UUID;

public record OrderCreatedEvent(UUID buyerId, UUID sellerId, UUID orderId, String orderNumber) implements DomainEvent {
    @Override public String eventId() { return "OrderCreated"; }
    @Override public UUID operatorId() { return buyerId; }
    @Override public String message() { return "Đơn hàng " + orderNumber + " đã được tạo"; }
}
