package com.nexus.notification.service;

import com.nexus.common.api.PageResponse;
import com.nexus.common.event.DomainEvent;
import com.nexus.notification.dto.admin.EventLogResponse;
import com.nexus.notification.dto.admin.EventLogSummaryResponse;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface EventLogService {
    void record(DomainEvent event);                                                   // Add New Event Log
    PageResponse<EventLogSummaryResponse> search(String keyword, String action, UUID operatorId,
                                                 Instant from, Instant to, Pageable pageable); // View List
    EventLogResponse getById(UUID id);                                                // View Detail
}
