package com.nexus.user.dto.buyer;

import java.util.UUID;

/** Minimal recipient data shared with internal order-creation workflows. */
public record ShippingRecipientResponse(
        UUID userId,
        String fullName,
        String username,
        String phone,
        String address
) {
}
