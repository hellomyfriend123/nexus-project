-- Nexus AI Support — successful prompt/response pairs, owned by the authenticated user.
-- Run once on an existing database; safe to re-run.
CREATE SCHEMA IF NOT EXISTS nexus_ai;

CREATE TABLE IF NOT EXISTS nexus_ai.support_chat_history (
    id              UUID        PRIMARY KEY,
    user_id         UUID        NOT NULL,
    user_message    TEXT        NOT NULL,
    assistant_reply TEXT        NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_ai_support_history_user_created
    ON nexus_ai.support_chat_history (user_id, created_at DESC, id DESC);

COMMENT ON TABLE nexus_ai.support_chat_history
    IS 'Successful Nexus AI Support chat turns, scoped to the authenticated user';
