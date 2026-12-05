package com.nexus.ai.controller;

import com.nexus.ai.client.GeminiApiException;
import com.nexus.ai.dto.SupportChatHistoryEntry;
import com.nexus.ai.service.SupportChatService;
import com.nexus.common.api.ApiError;
import com.nexus.common.security.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/ai/support")
@PreAuthorize("hasAnyRole('BUYER', 'SELLER')")
@Tag(name = "AI Support", description = "Nexus AI Support chat and per-user history")
@SecurityRequirement(name = "bearerAuth")
public class GeminiChatController {

    private static final Logger log = LoggerFactory.getLogger(GeminiChatController.class);

    private final SupportChatService supportChatService;

    public GeminiChatController(SupportChatService supportChatService) {
        this.supportChatService = supportChatService;
    }

    @PostMapping("/chat")
    @Operation(summary = "Send a support question to Gemini and save the successful turn")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Gemini reply and saved history entry",
                    content = @Content(schema = @Schema(implementation = SupportChatHistoryEntry.class))),
            @ApiResponse(responseCode = "400", description = "Invalid message"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid bearer token"),
            @ApiResponse(responseCode = "403", description = "Only BUYER and SELLER roles can use support chat"),
            @ApiResponse(responseCode = "502", description = "Gemini API rejected or could not process the request",
                    content = @Content(schema = @Schema(implementation = ChatErrorResponse.class))),
            @ApiResponse(responseCode = "503", description = "Chat history database is unavailable",
                    content = @Content(schema = @Schema(implementation = ChatErrorResponse.class))),
            @ApiResponse(responseCode = "500", description = "Unexpected backend error; check backend logs",
                    content = @Content(schema = @Schema(implementation = ApiError.class)))
    })
    public ResponseEntity<?> chat(@Valid @RequestBody ChatRequest request) {
        try {
            SupportChatHistoryEntry response = request.context() == null
                    ? supportChatService.send(SecurityUtils.currentUserId(), request.message())
                    : supportChatService.send(
                            SecurityUtils.currentUserId(), request.message(), request.context());
            return ResponseEntity.ok(response);
        } catch (GeminiApiException exception) {
            log.warn("Gemini support request failed (upstream status {}): {}",
                    exception.getUpstreamStatus(), exception.getMessage());
            Map<String, Integer> data = exception.getUpstreamStatus() == null
                    ? Map.of()
                    : Map.of("upstreamStatus", exception.getUpstreamStatus());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(new ChatErrorResponse("GEMINI_API_ERROR", exception.getMessage(), data));
        } catch (DataAccessException exception) {
            return historyUnavailable(exception);
        }
    }

    @GetMapping("/history")
    @Operation(summary = "Get the latest 50 saved support chat turns for the authenticated user")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Chat history in chronological order",
                    content = @Content(array = @ArraySchema(
                            schema = @Schema(implementation = SupportChatHistoryEntry.class)))),
            @ApiResponse(responseCode = "401", description = "Missing or invalid bearer token"),
            @ApiResponse(responseCode = "403", description = "Only BUYER and SELLER roles can use support chat"),
            @ApiResponse(responseCode = "503", description = "Chat history database is unavailable",
                    content = @Content(schema = @Schema(implementation = ChatErrorResponse.class))),
            @ApiResponse(responseCode = "500", description = "Unexpected backend error; check backend logs",
                    content = @Content(schema = @Schema(implementation = ApiError.class)))
    })
    public ResponseEntity<?> history() {
        try {
            return ResponseEntity.ok(supportChatService.history(SecurityUtils.currentUserId()));
        } catch (DataAccessException exception) {
            return historyUnavailable(exception);
        }
    }

    private ResponseEntity<ChatErrorResponse> historyUnavailable(DataAccessException exception) {
        log.error("AI support history database operation failed", exception);
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(new ChatErrorResponse(
                        "AI_HISTORY_UNAVAILABLE",
                        "Không thể truy cập lịch sử chat. Kiểm tra kết nối database và chạy migration db/09-ai-support-history.sql.",
                        Map.of()));
    }

    public record ChatRequest(
            @NotBlank @Size(max = 2000) String message,
            @Size(max = 10000) String context
    ) {
        public ChatRequest(String message) {
            this(message, null);
        }
    }

    public record ChatErrorResponse(String error, String message, Map<String, Integer> data) {
    }
}
