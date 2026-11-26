package com.nexus.fulfillment.dto.common;

import java.math.BigDecimal;
import java.util.UUID;

/** Thông tin biến thể (SKU) công khai kèm tồn kho cho người mua xem/chọn trên trang chi tiết sản phẩm. */
public record PublicProductSkuResponse(
        UUID id,
        UUID productId,
        String skuCode,
        String name,
        BigDecimal price,
        int availableQuantity
) {
}
