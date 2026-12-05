package com.nexus.ai.service;

import com.nexus.ai.client.GeminiApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
@ConditionalOnProperty(name = "nexus.ai.gemini.connectivity-check", havingValue = "true")
public class GeminiConnectivityCheckRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(GeminiConnectivityCheckRunner.class);
    private static final String PROMPT = "Reply with exactly: Nexus AI connected successfully.";
    private static final String EXPECTED_TEXT = "Nexus AI connected successfully";

    private final GeminiService geminiService;

    public GeminiConnectivityCheckRunner(GeminiService geminiService) {
        this.geminiService = geminiService;
    }

    @Override
    public void run(ApplicationArguments args) {
        String response = geminiService.generateContent(PROMPT);
        if (!response.contains(EXPECTED_TEXT)) {
            throw new GeminiApiException("Gemini connectivity check returned an unexpected response.");
        }
        log.info("Gemini connectivity check succeeded: {}", response);
    }
}
