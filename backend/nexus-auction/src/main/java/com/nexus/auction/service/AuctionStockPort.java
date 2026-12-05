package com.nexus.auction.service;
import java.util.UUID;
public interface AuctionStockPort {
 void verifyProduct(UUID sellerId, UUID productId);
 Selection reserve(UUID auctionId, UUID sellerId, UUID productId, UUID skuId);
 void release(UUID auctionId);
 record Selection(UUID skuId, String code, String name) {}
}
