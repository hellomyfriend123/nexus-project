package com.nexus.integration;

import com.nexus.common.event.OrderCancelledEvent;
import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.event.OrderPaidEvent;
import com.nexus.common.event.BidPlacedEvent;
import com.nexus.common.event.SystemEvent;
import com.nexus.notification.enums.NotificationEventType;
import com.nexus.notification.service.NotificationService;
import org.springframework.context.event.EventListener;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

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

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onSystemEvent(SystemEvent event) {
        if (!"UserLoggedIn".equals(event.eventId())) {
            return;
        }

        notificationService.create(
                event.operatorId(),
                NotificationEventType.SYSTEM_ANNOUNCEMENT,
                "Đăng nhập thành công",
                "Tài khoản của bạn vừa đăng nhập thành công.",
                null,
                null);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onBidPlaced(BidPlacedEvent event) {
        notificationService.create(
                event.bidderId(),
                NotificationEventType.BID_PLACED,
                "Đặt giá thành công",
                "Bạn đã đặt giá " + event.amount().toPlainString()
                        + " thành công trong phiên đấu giá.",
                "AUCTION",
                event.auctionId());

        if (event.previousHighestBidderId() != null
                && !event.previousHighestBidderId().equals(event.bidderId())) {
            notificationService.create(
                    event.previousHighestBidderId(),
                    NotificationEventType.OUTBID,
                    "Bạn đã bị vượt giá",
                    "Giá của bạn đã bị vượt. Phiên đấu giá hiện đang ở mức "
                            + event.amount().toPlainString() + ".",
                    "AUCTION",
                    event.auctionId());
        }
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
