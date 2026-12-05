package com.nexus.integration;
import com.nexus.fulfillment.service.SellerOrderAccessVerifier;
import com.nexus.commerce.service.OrderService;
import com.nexus.commerce.repository.OrderRepository;
import com.nexus.common.exception.ForbiddenOperationException;
import com.nexus.common.exception.BusinessException;
import org.springframework.stereotype.Component;
import java.util.UUID;
@Component
public class SellerShipmentOrderAccess implements SellerOrderAccessVerifier {
    private final OrderService orders;
    private final OrderRepository repository;
    public SellerShipmentOrderAccess(OrderService orders, OrderRepository repository) { this.orders = orders; this.repository = repository; }
    @Override public void verifyAccess(UUID sellerId, UUID orderId) { orders.getSellerOrder(sellerId, orderId); }
    @Override public ShippingOrder lockForCreation(UUID sellerId, UUID orderId) {
        var order = repository.findForShipmentById(orderId).orElseThrow(() -> new BusinessException("Không tìm thấy đơn hàng"));
        if (sellerId == null || !sellerId.equals(order.getSellerId())) throw new ForbiddenOperationException("Bạn không có quyền tạo vận đơn cho đơn hàng này");
        return new ShippingOrder("AUCTION".equals(order.getOrderType().name()), "CANCELLED".equals(order.getStatus().name()) || "COMPLETED".equals(order.getStatus().name()));
    }
}
