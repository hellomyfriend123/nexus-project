package com.nexus.notification.dto.admin;

import java.time.Instant;
import java.util.UUID;

public record EventLogSummaryResponse(UUID id, String action, String message, UUID operatorId, Instant createdAt) {
}
