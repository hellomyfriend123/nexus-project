package com.nexus.notification.service.impl;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.nexus.common.event.SystemEvent;
import com.nexus.notification.listener.EventLogListener;
import com.nexus.notification.service.EventLogService;

@ExtendWith(MockitoExtension.class)
class EventLogListenerTest {
    @Mock EventLogService eventLogService;
    @InjectMocks EventLogListener listener;

    @Test
    void onEvent_serviceFails_exceptionIsSwallowed() {
        SystemEvent event = SystemEvent.of("UserLoggedIn", UUID.randomUUID(), "x");
        doThrow(new RuntimeException("db down")).when(eventLogService).record(event);

        assertThatCode(() -> listener.onEvent(event)).doesNotThrowAnyException();
    }
}
