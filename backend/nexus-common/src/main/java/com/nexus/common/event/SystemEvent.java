package com.nexus.common.event;

import java.util.Map;
import java.util.UUID;

public record SystemEvent(String eventId, UUID operatorId, String message, Map<String, Object> data)
        implements DomainEvent {

    public static SystemEvent of(String eventId, UUID operatorId, String message) {
        return new SystemEvent(eventId, operatorId, message, Map.of());
    }

    public static SystemEvent of(String eventId, UUID operatorId, String message, Map<String, Object> data) {
        return new SystemEvent(eventId, operatorId, message, data == null ? Map.of() : data);
    }
}
