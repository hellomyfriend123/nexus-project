package com.nexus.fulfillment.controller.common;

import com.nexus.fulfillment.dto.common.PublicProductSkuResponse;
import com.nexus.fulfillment.service.SkuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Endpoint công khai trả danh sách biến thể (SKU) + tồn kho theo sản phẩm cho người mua. */
@RestController
@RequestMapping("/api/v1/catalog/products")
@Tag(name = "Fulfillment — Public SKU", description = "Biến thể SKU & tồn kho công khai theo sản phẩm")
@RequiredArgsConstructor
public class FulfillmentPublicController {

    private final SkuService skuService;

    @GetMapping("/{productId}/skus")
    @PreAuthorize("permitAll()")
    @Operation(summary = "Danh sách biến thể (SKU) và tồn kho khả dụng của sản phẩm. Không cần đăng nhập.")
    public List<PublicProductSkuResponse> listProductSkus(@PathVariable UUID productId) {
        return skuService.listPublicByProduct(productId);
    }
}
