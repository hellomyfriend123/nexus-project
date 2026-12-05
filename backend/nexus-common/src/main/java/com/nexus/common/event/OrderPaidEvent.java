package com.nexus.common.event;

import java.util.UUID;

public record OrderPaidEvent(UUID buyerId, UUID orderId, String orderNumber) implements DomainEvent {
    @Override public String eventId() { return "OrderPaid"; }
    @Override public UUID operatorId() { return buyerId; }
    @Override public String message() { return "Đơn hàng " + orderNumber + " đã được thanh toán"; }
}
