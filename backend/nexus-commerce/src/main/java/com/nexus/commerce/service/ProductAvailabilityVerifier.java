package com.nexus.commerce.service;
import java.util.Collection;
import java.util.UUID;
public interface ProductAvailabilityVerifier { void verify(Collection<UUID> ids);
 void verifyStock(Collection<PurchaseLine> lines);
 record PurchaseLine(UUID productId, UUID skuId, int quantity) {} }
