package com.nexus.fulfillment.service;

import com.nexus.common.api.PageResponse;
import com.nexus.fulfillment.dto.common.PublicProductSkuResponse;
import com.nexus.fulfillment.dto.common.SkuResponse;
import com.nexus.fulfillment.dto.seller.CreateSkuRequest;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** SKU — endpoint nội bộ phục vụ FR-05 và FR-13 (lọc tồn kho theo Seller). */
public interface SkuService {
    void delete(UUID sellerId, UUID skuId);

    /**
     * Tạo SKU cho Seller đang đăng nhập và <b>đồng thời</b> tạo một bản ghi {@code Inventory}
     * ở kho ACTIVE mặc định (kho ACTIVE đầu tiên theo mã kho).
     *
     * @param sellerId lấy từ token, không nhận từ request
     */
    SkuResponse create(UUID sellerId, CreateSkuRequest request);

    /** Danh sách SKU của Seller đang đăng nhập. */
    PageResponse<SkuResponse> listBySeller(UUID sellerId, Pageable pageable);

    /** Seller cập nhật tên, giá gốc (costPrice) và giá bán riêng (price) của SKU. */
    SkuResponse update(UUID sellerId, UUID skuId, String name, BigDecimal costPrice, BigDecimal price);

    SkuResponse update(UUID sellerId, UUID skuId, String name, BigDecimal costPrice, BigDecimal price, java.util.List<com.nexus.fulfillment.dto.common.VariantAttribute> attributes);

    SkuResponse updateSelling(UUID sellerId, UUID skuId, boolean sellingEnabled);

    /** Danh sách biến thể SKU công khai kèm tồn kho khả dụng theo sản phẩm. */
    List<PublicProductSkuResponse> listPublicByProduct(UUID productId);
}
