package com.nexus.notification.listener;

import com.nexus.common.event.DomainEvent;
import com.nexus.notification.service.EventLogService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class EventLogListener {

    private final EventLogService eventLogService;

    /** Bắt mọi DomainEvent; chỉ ghi khi giao dịch nghiệp vụ đã commit (rollback thì không có log). */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onEvent(DomainEvent event) {
        try {
            eventLogService.record(event);
        } catch (RuntimeException e) {
            // Lỗi ghi log không được làm hỏng nghiệp vụ đã thành công.
            log.warn("Không ghi được event log cho '{}': {}", event.eventId(), e.getMessage());
        }
    }
}
