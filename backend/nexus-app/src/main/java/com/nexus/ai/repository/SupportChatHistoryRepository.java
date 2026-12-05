package com.nexus.ai.repository;

import com.nexus.ai.dto.SupportChatHistoryEntry;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Repository
public class SupportChatHistoryRepository {

    private static final RowMapper<SupportChatHistoryEntry> ROW_MAPPER = (resultSet, rowNumber) ->
            new SupportChatHistoryEntry(
                    resultSet.getObject("id", UUID.class),
                    resultSet.getString("user_message"),
                    resultSet.getString("assistant_reply"),
                    resultSet.getTimestamp("created_at").toInstant());

    private final JdbcTemplate jdbcTemplate;

    public SupportChatHistoryRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public SupportChatHistoryEntry save(UUID userId, String userMessage, String reply) {
        UUID id = UUID.randomUUID();
        Instant createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
        jdbcTemplate.update("""
                INSERT INTO nexus_ai.support_chat_history
                    (id, user_id, user_message, assistant_reply, created_at)
                VALUES (?, ?, ?, ?, ?)
                """, id, userId, userMessage, reply, Timestamp.from(createdAt));
        return new SupportChatHistoryEntry(id, userMessage, reply, createdAt);
    }

    public List<SupportChatHistoryEntry> findRecentByUser(UUID userId, int limit) {
        return jdbcTemplate.query("""
                SELECT id, user_message, assistant_reply, created_at
                FROM (
                    SELECT id, user_message, assistant_reply, created_at
                    FROM nexus_ai.support_chat_history
                    WHERE user_id = ?
                    ORDER BY created_at DESC, id DESC
                    LIMIT ?
                ) recent
                ORDER BY created_at ASC, id ASC
                """, ROW_MAPPER, userId, limit);
    }
}
