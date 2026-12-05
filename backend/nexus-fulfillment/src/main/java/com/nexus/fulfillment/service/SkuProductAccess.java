package com.nexus.fulfillment.service;
import java.util.UUID;
public interface SkuProductAccess { void lockOwnedProduct(UUID sellerId, UUID productId); }
