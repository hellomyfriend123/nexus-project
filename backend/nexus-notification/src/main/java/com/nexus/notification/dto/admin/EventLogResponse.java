package com.nexus.notification.dto.admin;

import java.time.Instant;
import java.util.UUID;

public record EventLogResponse(UUID id, String action, String message, UUID operatorId,
        String payload, Instant createdAt) {
}
