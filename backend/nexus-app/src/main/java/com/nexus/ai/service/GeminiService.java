package com.nexus.ai.service;

import com.nexus.ai.client.GeminiClient;
import org.springframework.stereotype.Service;

@Service
public class GeminiService {

    private final GeminiClient geminiClient;

    public GeminiService(GeminiClient geminiClient) {
        this.geminiClient = geminiClient;
    }

    public String generateContent(String prompt) {
        return geminiClient.generateContent(prompt);
    }
}
