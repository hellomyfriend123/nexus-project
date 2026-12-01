package com.nexus.notification.service.impl;

import com.nexus.common.api.ErrorCode;
import com.nexus.common.api.PageResponse;
import com.nexus.common.event.DomainEvent;
import com.nexus.common.exception.BusinessException;
import com.nexus.common.exception.ResourceNotFoundException;
import com.nexus.notification.dto.admin.EventLogResponse;
import com.nexus.notification.dto.admin.EventLogSummaryResponse;
import com.nexus.notification.entity.EventLog;
import com.nexus.notification.mapper.EventLogMapper;
import com.nexus.notification.repository.EventLogRepository;
import com.nexus.notification.service.EventLogService;
import com.nexus.notification.specification.EventLogSpecification;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
@RequiredArgsConstructor
public class EventLogServiceImpl implements EventLogService {

    private static final Set<String> SORTABLE = Set.of("createdAt", "action", "message", "operatorId");
    private static final int MAX_PAGE_SIZE = 100;

    private final EventLogRepository eventLogRepository;
    private final ObjectMapper objectMapper;

    /** REQUIRES_NEW: chạy sau khi giao dịch nghiệp vụ đã commit nên cần giao dịch riêng để ghi. */
    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(DomainEvent event) {
        eventLogRepository.save(EventLog.builder()
                .action(truncate(event.eventId(), 100))
                .message(truncate(event.message(), 500))
                .operatorId(event.operatorId())
                .payload(toJson(event))
                .build());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<EventLogSummaryResponse> search(String keyword, String action, UUID operatorId,
                                                        Instant from, Instant to, Pageable pageable) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "from không được sau to");
        }
        return PageResponse.from(
                eventLogRepository.findAll(
                        EventLogSpecification.filter(keyword, action, operatorId, from, to), sanitize(pageable)),
                EventLogMapper::toSummary);
    }

    @Override
    @Transactional(readOnly = true)
    public EventLogResponse getById(UUID id) {
        return eventLogRepository.findByIdAndDeletedAtIsNull(id)
                .map(EventLogMapper::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("EventLog", id));
    }

    // ---------- helpers ----------

    private String toJson(DomainEvent event) {
        try {
            return objectMapper.writeValueAsString(event);
        } catch (RuntimeException e) {
            // Vẫn ghi sự kiện (action/message/operator) thay vì làm mất nó vì lỗi serialize.
            return "{\"error\":\"không serialize được nội dung event\"}";
        }
    }

    /** Mặc định mới nhất trước; chỉ cho sắp theo cột trong whitelist; giới hạn size; id làm tie-breaker. */
    private Pageable sanitize(Pageable pageable) {
        Sort sort = pageable.getSort();
        for (Sort.Order order : sort) {
            if (!SORTABLE.contains(order.getProperty())) {
                throw new BusinessException(ErrorCode.BAD_REQUEST,
                        "Không hỗ trợ sắp xếp theo '" + order.getProperty() + "'. Cho phép: " + SORTABLE);
            }
        }
        if (sort.isUnsorted()) {
            sort = Sort.by(Sort.Direction.DESC, "createdAt");
        }
        sort = sort.and(Sort.by(Sort.Direction.DESC, "id"));
        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_PAGE_SIZE);
        return PageRequest.of(Math.max(pageable.getPageNumber(), 0), size, sort);
    }

    private static String truncate(String s, int max) {
        if (s == null) {
            return "";
        }
        return s.length() <= max ? s : s.substring(0, max);
    }
}
