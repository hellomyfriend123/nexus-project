package com.nexus.integration;
import com.nexus.catalog.service.ProductService;
import com.nexus.fulfillment.service.SkuProductAccess;
import org.springframework.stereotype.Component;
import java.util.UUID;
@Component
public class SkuProductBridge implements SkuProductAccess {
    private final ProductService products;
    public SkuProductBridge(ProductService products) { this.products = products; }
    public void lockOwnedProduct(UUID sellerId, UUID productId) { products.lockSkuProduct(sellerId, productId); }
}
