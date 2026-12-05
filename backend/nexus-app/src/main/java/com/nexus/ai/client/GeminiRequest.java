package com.nexus.ai.client;

import java.util.List;

public record GeminiRequest(String model, List<Content> contents) {

    public record Content(List<Part> parts) {
    }

    public record Part(String text) {
    }
}
