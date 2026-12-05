package com.nexus.notification.controller.admin;

import com.nexus.common.api.PageResponse;
import com.nexus.notification.dto.admin.EventLogResponse;
import com.nexus.notification.dto.admin.EventLogSummaryResponse;
import com.nexus.notification.service.EventLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/notification/event-logs")
@Tag(name = "Notification — Admin", description = "SRS 3.2.1 — Event Logs Management")
@PreAuthorize("hasRole('ADMIN')")           // EVENT_LOG.VIEW / EVENT_LOG.VIEW_DETAIL (repo chưa có role Support)
@RequiredArgsConstructor
public class EventLogAdminController {

    private final EventLogService eventLogService;

    @GetMapping
    @Operation(summary = "View List Event Logs: tìm kiếm, lọc, sắp xếp, phân trang (mới nhất trước)")
    public PageResponse<EventLogSummaryResponse> list(@RequestParam(required = false) String keyword,
                                                      @RequestParam(required = false) String action,
                                                      @RequestParam(required = false) UUID operatorId,
                                                      @RequestParam(required = false) Instant from,
                                                      @RequestParam(required = false) Instant to,
                                                      Pageable pageable) {
        return eventLogService.search(keyword, action, operatorId, from, to, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "View Event Log's Detail")
    public EventLogResponse detail(@PathVariable UUID id) {
        return eventLogService.getById(id);
    }
}
