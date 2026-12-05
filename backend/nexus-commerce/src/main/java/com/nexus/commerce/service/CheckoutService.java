package com.nexus.commerce.service;

import com.nexus.commerce.dto.buyer.CheckoutRequest;
import com.nexus.commerce.dto.buyer.OrderResponse;

import java.util.List;
import java.util.UUID;

/**
 * Checkout — FR-19 (đặt hàng từ giỏ) và FR-22 (sinh đơn hàng).
 */
public interface CheckoutService {

    /**
     * FR-19/FR-22 — biến giỏ {@code ACTIVE} của Buyer thành các đơn theo Seller.
     *
     * <p>Các bước: lấy giỏ ACTIVE → nhóm dòng hàng theo Seller → tính và phân bổ mã giảm giá
     * trên toàn giỏ → lưu mỗi nhóm thành một Order + OrderItem → chuyển giỏ sang {@code CONVERTED}
     * → ghi nhận một lượt dùng mã giảm giá.</p>
     */
    List<OrderResponse> checkout(UUID buyerId, CheckoutRequest request);
}
