package com.nexus.ai.client;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Collectors;

@Component
public class GeminiClient {

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public GeminiClient(
            @Qualifier("geminiRestClient") RestClient restClient,
            @Value("${nexus.ai.gemini.api-key:}") String apiKey,
            @Value("${nexus.ai.gemini.model:gemini-3.8-flash}") String model) {
        this.restClient = restClient;
        this.apiKey = apiKey;
        this.model = model;
    }

    public String generateContent(String prompt) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new GeminiApiException("Gemini API key is not configured.");
        }

        GeminiRequest request = new GeminiRequest("models/" + model, List.of(
                new GeminiRequest.Content(List.of(new GeminiRequest.Part(prompt)))));
        try {
            GeminiResponse response = restClient.post()
                    .uri("/models/{model}:generateContent", model)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(GeminiResponse.class);
            return extractText(response);
        } catch (HttpStatusCodeException exception) {
            throw new GeminiApiException(httpErrorMessage(exception), exception.getStatusCode().value());
        } catch (ResourceAccessException exception) {
            throw new GeminiApiException("Could not connect to the Gemini API.");
        } catch (RestClientException exception) {
            throw new GeminiApiException("Gemini returned an unreadable response.");
        }
    }

    private String extractText(GeminiResponse response) {
        if (response == null || response.candidates() == null || response.candidates().isEmpty()) {
            throw new GeminiApiException("Gemini returned no response candidates.");
        }

        GeminiResponse.Content content = response.candidates().get(0).content();
        if (content == null || content.parts() == null || content.parts().isEmpty()) {
            throw new GeminiApiException("Gemini returned no response text.");
        }

        String text = content.parts().stream()
                .map(GeminiResponse.Part::text)
                .filter(Objects::nonNull)
                .collect(Collectors.joining());
        if (text.isBlank()) {
            throw new GeminiApiException("Gemini returned no response text.");
        }
        return text;
    }

    private String httpErrorMessage(HttpStatusCodeException exception) {
        int status = exception.getStatusCode().value();
        String responseBody = exception.getResponseBodyAsString().toLowerCase(Locale.ROOT);
        if (responseBody.contains("api_key_invalid") || responseBody.contains("api key not valid")) {
            return "Gemini API key is invalid.";
        }
        if ((status == 400 || status == 404)
                && responseBody.contains("model")
                && (responseBody.contains("not found") || responseBody.contains("not supported"))) {
            return "The configured Gemini model is not supported for content generation.";
        }
        if (status == 401 || status == 403) {
            return "Gemini rejected the API key or its permissions.";
        }
        if (status == 400 || status == 404) {
            return "Gemini rejected the request. Check API key access, configured model, and request format.";
        }
        if (status == 429) {
            return "Gemini quota or rate limit was exceeded.";
        }
        if (status >= 500) {
            return "Gemini API is temporarily unavailable.";
        }
        return "Gemini request failed with HTTP status " + status + ".";
    }
}
