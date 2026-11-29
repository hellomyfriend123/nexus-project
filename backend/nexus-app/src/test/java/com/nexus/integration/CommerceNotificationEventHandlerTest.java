package com.nexus.integration;

import com.nexus.common.event.OrderCancelledEvent;
import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.event.OrderPaidEvent;
import com.nexus.notification.enums.NotificationEventType;
import com.nexus.notification.service.NotificationService;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class CommerceNotificationEventHandlerTest {

    private final NotificationService notificationService = mock(NotificationService.class);
    private final CommerceNotificationEventHandler handler = new CommerceNotificationEventHandler(notificationService);

    @Test
    void orderCreated_notifiesBuyerAndSeller() {
        UUID buyerId = UUID.randomUUID();
        UUID sellerId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        handler.onOrderCreated(new OrderCreatedEvent(buyerId, sellerId, orderId, "ORD-123"));

        verify(notificationService).create(
                buyerId,
                NotificationEventType.ORDER_CREATED,
                "Đơn hàng đã được tạo",
                "Đơn hàng ORD-123 đã được tạo thành công.",
                "ORDER",
                orderId);
        verify(notificationService).create(
                sellerId,
                NotificationEventType.ORDER_CREATED,
                "Bạn có đơn hàng mới",
                "Đơn hàng ORD-123 vừa được đặt.",
                "ORDER",
                orderId);
    }

    @Test
    void orderPaid_createsBuyerNotification() {
        UUID buyerId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        handler.onOrderPaid(new OrderPaidEvent(buyerId, orderId, "ORD-123"));

        verify(notificationService).create(
                buyerId,
                NotificationEventType.ORDER_PAID,
                "Đơn hàng đã được thanh toán",
                "Đơn hàng ORD-123 đã được thanh toán thành công.",
                "ORDER",
                orderId);
    }

    @Test
    void buyerCancellation_notifiesBuyerAndSeller() {
        UUID buyerId = UUID.randomUUID();
        UUID sellerId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        handler.onOrderCancelled(new OrderCancelledEvent(buyerId, sellerId, orderId, "ORD-123"));

        verify(notificationService).create(
                buyerId,
                NotificationEventType.ORDER_CANCELLED,
                "Đơn hàng đã hủy",
                "Bạn đã hủy đơn hàng ORD-123.",
                "ORDER",
                orderId);
        verify(notificationService).create(
                sellerId,
                NotificationEventType.ORDER_CANCELLED,
                "Đơn hàng đã bị hủy",
                "Buyer đã hủy đơn hàng ORD-123.",
                "ORDER",
                orderId);
    }
}
