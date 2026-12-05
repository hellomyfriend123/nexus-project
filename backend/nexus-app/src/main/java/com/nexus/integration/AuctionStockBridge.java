package com.nexus.integration;
import com.nexus.auction.service.AuctionStockPort;
import com.nexus.catalog.service.ProductService;
import com.nexus.fulfillment.service.AuctionStockService;
import org.springframework.stereotype.Component;
import java.util.UUID;
@Component
public class AuctionStockBridge implements AuctionStockPort {
 private final ProductService products; private final AuctionStockService stock;
 public AuctionStockBridge(ProductService products, AuctionStockService stock) { this.products=products; this.stock=stock; }
 public void verifyProduct(UUID sellerId, UUID productId) { products.lockAuctionProduct(sellerId, productId); }
 public Selection reserve(UUID auctionId, UUID sellerId, UUID productId, UUID skuId) { var s=stock.reserve(auctionId,sellerId,productId,skuId); return new Selection(s.skuId(),s.code(),s.name()); }
 public void release(UUID auctionId) { stock.release(auctionId); }
}
