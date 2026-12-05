package com.nexus.notification.repository;

import com.nexus.notification.entity.EventLog;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface EventLogRepository extends JpaRepository<EventLog, UUID>, JpaSpecificationExecutor<EventLog> {
    Optional<EventLog> findByIdAndDeletedAtIsNull(UUID id);
}
