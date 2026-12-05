package com.nexus.app.integration.catalog;

import com.nexus.catalog.service.ProductReviewPurchaseVerifier;
import com.nexus.commerce.dto.buyer.OrderResponse;
import com.nexus.commerce.service.OrderService;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Nối xác thực đánh giá sản phẩm với đơn hàng thuộc module commerce. */
@Component
public class CommerceProductReviewPurchaseVerifier implements ProductReviewPurchaseVerifier {

    private final OrderService orderService;

    public CommerceProductReviewPurchaseVerifier(OrderService orderService) {
        this.orderService = orderService;
    }

    @Override
    public boolean canReview(UUID buyerId, UUID productId, UUID orderId) {
        OrderResponse order = orderService.getBuyerOrder(buyerId, orderId);
        return "COMPLETED".equals(order.status())
                && order.items().stream().anyMatch(item -> productId.equals(item.productId()));
    }
}
