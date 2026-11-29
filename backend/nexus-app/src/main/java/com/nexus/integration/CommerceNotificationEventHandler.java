package com.nexus.integration;

import com.nexus.common.event.OrderCancelledEvent;
import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.event.OrderPaidEvent;
import com.nexus.notification.enums.NotificationEventType;
import com.nexus.notification.service.NotificationService;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class CommerceNotificationEventHandler {

    private final NotificationService notificationService;

    public CommerceNotificationEventHandler(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @EventListener
    public void onOrderCreated(OrderCreatedEvent event) {
        createOrderNotification(
                event.buyerId(),
                NotificationEventType.ORDER_CREATED,
                "Đơn hàng đã được tạo",
                "Đơn hàng " + event.orderNumber() + " đã được tạo thành công.",
                event.orderId());
        createOrderNotification(
                event.sellerId(),
                NotificationEventType.ORDER_CREATED,
                "Bạn có đơn hàng mới",
                "Đơn hàng " + event.orderNumber() + " vừa được đặt.",
                event.orderId());
    }

    @EventListener
    public void onOrderPaid(OrderPaidEvent event) {
        createOrderNotification(
                event.buyerId(),
                NotificationEventType.ORDER_PAID,
                "Đơn hàng đã được thanh toán",
                "Đơn hàng " + event.orderNumber() + " đã được thanh toán thành công.",
                event.orderId());
    }

    @EventListener
    public void onOrderCancelled(OrderCancelledEvent event) {
        createOrderNotification(
                event.buyerId(),
                NotificationEventType.ORDER_CANCELLED,
                "Đơn hàng đã hủy",
                "Bạn đã hủy đơn hàng " + event.orderNumber() + ".",
                event.orderId());
        createOrderNotification(
                event.sellerId(),
                NotificationEventType.ORDER_CANCELLED,
                "Đơn hàng đã bị hủy",
                "Buyer đã hủy đơn hàng " + event.orderNumber() + ".",
                event.orderId());
    }

    private void createOrderNotification(
            UUID userId,
            NotificationEventType eventType,
            String title,
            String content,
            UUID orderId) {
        notificationService.create(userId, eventType, title, content, "ORDER", orderId);
    }
}
