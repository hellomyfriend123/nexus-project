package com.nexus.catalog.service;

import java.util.UUID;

/** Cổng kiểm tra đơn hàng đã hoàn thành và có chứa sản phẩm cần đánh giá. */
public interface ProductReviewPurchaseVerifier {

    boolean canReview(UUID buyerId, UUID productId, UUID orderId);
}
