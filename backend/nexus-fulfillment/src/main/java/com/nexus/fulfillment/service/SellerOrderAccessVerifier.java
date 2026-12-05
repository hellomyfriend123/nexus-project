package com.nexus.fulfillment.service;
import java.util.UUID;
/** Application bridge: fulfillment must not depend directly on commerce. */
public interface SellerOrderAccessVerifier {
    void verifyAccess(UUID sellerId, UUID orderId);
    ShippingOrder lockForCreation(UUID sellerId, UUID orderId);
    record ShippingOrder(boolean auction, boolean closed) {}
}
