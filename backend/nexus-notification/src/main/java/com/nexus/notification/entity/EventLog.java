package com.nexus.notification.entity;

import com.nexus.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

/** Nhật ký sự kiện (SRS 3.2.1). Chỉ ghi thêm, không sửa: mọi cột nghiệp vụ updatable = false. */
@Entity
@Table(name = "event_logs", schema = "nexus_notification")
@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class EventLog extends BaseEntity {

    @Column(name = "action", nullable = false, updatable = false, length = 100)
    private String action;

    @Column(name = "message", nullable = false, updatable = false, length = 500)
    private String message;

    @Column(name = "operator_id", updatable = false)
    private UUID operatorId;

    @Column(name = "payload", nullable = false, updatable = false, columnDefinition = "text")
    private String payload;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}