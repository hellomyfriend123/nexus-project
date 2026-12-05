package com.nexus.ai.dto;

import java.time.Instant;
import java.util.UUID;

public record SupportChatHistoryEntry(
        UUID id,
        String userMessage,
        String reply,
        Instant createdAt
) {
}
