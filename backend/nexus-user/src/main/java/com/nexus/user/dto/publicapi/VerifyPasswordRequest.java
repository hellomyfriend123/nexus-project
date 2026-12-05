package com.nexus.user.dto.publicapi;

import jakarta.validation.constraints.NotBlank;

/** Bước 1 đổi mật khẩu: kiểm tra mật khẩu hiện tại có đúng không. */
public record VerifyPasswordRequest(
        @NotBlank(message = "Mật khẩu hiện tại không được để trống")
        String currentPassword
) {
}
