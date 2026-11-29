package com.nexus.common.event;

import java.util.UUID;

public record OrderCancelledEvent(UUID buyerId, UUID sellerId, UUID orderId, String orderNumber) {
}
