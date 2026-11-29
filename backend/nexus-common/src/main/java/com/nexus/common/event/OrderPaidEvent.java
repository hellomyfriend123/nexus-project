package com.nexus.common.event;

import java.util.UUID;

public record OrderPaidEvent(UUID buyerId, UUID orderId, String orderNumber) {
}
