package com.nexus.common.event;

import java.util.UUID;

/** Event được ghi vào event log (SRS 3.2.1). eventId lấy đúng theo bảng Event Message của SRS. */
public interface DomainEvent {
    String eventId();                         // "OrderPaid", "UserLoggedIn"...
    UUID operatorId();                        // người thực hiện; null = hệ thống
    default String message() { return eventId(); }
}
