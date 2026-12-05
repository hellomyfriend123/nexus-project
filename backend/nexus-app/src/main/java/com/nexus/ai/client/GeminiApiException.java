package com.nexus.ai.client;

public class GeminiApiException extends RuntimeException {

    private final Integer upstreamStatus;

    public GeminiApiException(String message) {
        this(message, null);
    }

    public GeminiApiException(String message, Integer upstreamStatus) {
        super(message);
        this.upstreamStatus = upstreamStatus;
    }

    public Integer getUpstreamStatus() {
        return upstreamStatus;
    }
}
