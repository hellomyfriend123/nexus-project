package com.nexus.notification.mapper;

import com.nexus.notification.dto.admin.EventLogResponse;
import com.nexus.notification.dto.admin.EventLogSummaryResponse;
import com.nexus.notification.entity.EventLog;

public final class EventLogMapper {

    private EventLogMapper() {}

    public static EventLogSummaryResponse toSummary(EventLog e) {
        return new EventLogSummaryResponse(e.getId(), e.getAction(), e.getMessage(), e.getOperatorId(), e.getCreatedAt());
    }

    public static EventLogResponse toResponse(EventLog e) {
        return new EventLogResponse(e.getId(), e.getAction(), e.getMessage(), e.getOperatorId(),
                e.getPayload(), e.getCreatedAt());
    }
}