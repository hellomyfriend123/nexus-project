package com.nexus.notification.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.nexus.common.event.OrderPaidEvent;
import com.nexus.common.event.SystemEvent;
import com.nexus.common.exception.BusinessException;
import com.nexus.common.exception.ResourceNotFoundException;
import com.nexus.notification.entity.EventLog;
import com.nexus.notification.repository.EventLogRepository;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import tools.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class EventLogServiceImplTest {

    @Mock EventLogRepository eventLogRepository;
    @Mock ObjectMapper objectMapper;
    @InjectMocks EventLogServiceImpl service;

    @Test
    void record_savesActionMessageOperatorAndPayload() {
        UUID buyer = UUID.randomUUID();
        OrderPaidEvent event = new OrderPaidEvent(buyer, UUID.randomUUID(), "ORD-1");
        when(objectMapper.writeValueAsString(event)).thenReturn("{\"orderNumber\":\"ORD-1\"}");

        service.record(event);

        ArgumentCaptor<EventLog> captor = ArgumentCaptor.forClass(EventLog.class);
        verify(eventLogRepository).save(captor.capture());
        EventLog saved = captor.getValue();
        assertThat(saved.getAction()).isEqualTo("OrderPaid");
        assertThat(saved.getOperatorId()).isEqualTo(buyer);
        assertThat(saved.getMessage()).contains("ORD-1");
        assertThat(saved.getPayload()).isEqualTo("{\"orderNumber\":\"ORD-1\"}");
    }

    @Test
    void record_serializationFails_stillSavesEvent() {
        SystemEvent event = SystemEvent.of("UserLoggedIn", UUID.randomUUID(), "ok");
        when(objectMapper.writeValueAsString(event)).thenThrow(new IllegalStateException("boom"));

        service.record(event);

        ArgumentCaptor<EventLog> captor = ArgumentCaptor.forClass(EventLog.class);
        verify(eventLogRepository).save(captor.capture());
        assertThat(captor.getValue().getAction()).isEqualTo("UserLoggedIn");
        assertThat(captor.getValue().getPayload()).contains("error");
    }

    @Test
    void record_truncatesVeryLongMessage() {
        SystemEvent event = SystemEvent.of("X", null, "m".repeat(2000));
        when(objectMapper.writeValueAsString(event)).thenReturn("{}");

        service.record(event);

        ArgumentCaptor<EventLog> captor = ArgumentCaptor.forClass(EventLog.class);
        verify(eventLogRepository).save(captor.capture());
        assertThat(captor.getValue().getMessage()).hasSize(500);
    }

    @Test
    void getById_missingOrDeleted_throwsNotFound() {
        UUID id = UUID.randomUUID();
        when(eventLogRepository.findByIdAndDeletedAtIsNull(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getById(id)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void search_unknownSortColumn_isRejected() {
        assertThatThrownBy(() -> service.search(null, null, null, null, null,
                PageRequest.of(0, 10, Sort.by("payload"))))
                .isInstanceOf(BusinessException.class);
        verifyNoInteractions(eventLogRepository);
    }

    @Test
    void search_fromAfterTo_isRejected() {
        Instant now = Instant.now();
        assertThatThrownBy(() -> service.search(null, null, null, now, now.minusSeconds(60), PageRequest.of(0, 10)))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void search_defaultsToNewestFirst_andCapsPageSize() {
        when(eventLogRepository.findAll(ArgumentMatchers.<Specification<EventLog>>any(), any(Pageable.class)))
                .thenReturn(Page.empty());

        service.search(null, null, null, null, null, PageRequest.of(0, 5000));

        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(eventLogRepository).findAll(ArgumentMatchers.<Specification<EventLog>>any(), captor.capture());
        assertThat(captor.getValue().getPageSize()).isEqualTo(100);
        assertThat(captor.getValue().getSort().getOrderFor("createdAt").isDescending()).isTrue();
    }
}
