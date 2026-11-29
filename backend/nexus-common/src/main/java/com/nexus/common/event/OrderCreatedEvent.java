package com.nexus.common.event;

import java.util.UUID;

public record OrderCreatedEvent(UUID buyerId, UUID sellerId, UUID orderId, String orderNumber) {
}
