package com.nexus.integration;
import com.nexus.catalog.service.ProductService;
import com.nexus.commerce.service.ProductAvailabilityVerifier;
import org.springframework.stereotype.Component;
import java.util.Collection;
import java.util.UUID;
@Component
public class CatalogPurchaseAvailability implements ProductAvailabilityVerifier {
    private final ProductService products;
    private final com.nexus.fulfillment.service.AuctionStockService stock;
    public CatalogPurchaseAvailability(ProductService products, com.nexus.fulfillment.service.AuctionStockService stock) { this.products = products; this.stock = stock; }
    @Override public void verifyStock(Collection<PurchaseLine> lines) {
        record Key(UUID productId, UUID skuId) {}
        var totals = new java.util.TreeMap<Key,Long>(java.util.Comparator.comparing((Key k) -> k.productId().toString()).thenComparing(k -> String.valueOf(k.skuId())));
        for (var line : lines) totals.merge(new Key(line.productId(),line.skuId()), (long)line.quantity(), Math::addExact);
        totals.forEach((key, count) -> stock.verifyAvailable(key.productId(),key.skuId(),Math.toIntExact(count)));
    }
    @Override public void verify(Collection<UUID> ids) { products.verifyPurchasable(ids); }
}
