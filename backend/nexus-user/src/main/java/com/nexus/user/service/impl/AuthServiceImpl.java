package com.nexus.user.service.impl;

import com.nexus.common.api.ErrorCode;
import com.nexus.common.event.SystemEvent;
import com.nexus.common.exception.BusinessException;
import com.nexus.common.exception.DuplicateResourceException;
import com.nexus.common.exception.ResourceNotFoundException;
import com.nexus.common.security.SocialLoginResult;
import com.nexus.common.security.TokenService;
import com.nexus.common.security.oauth2.OAuth2LoginCodeStore;
import com.nexus.user.dto.common.UserResponse;
import com.nexus.user.dto.publicapi.AuthResponse;
import com.nexus.user.dto.publicapi.ChangePasswordRequest;
import com.nexus.user.dto.publicapi.LoginRequest;
import com.nexus.user.dto.publicapi.RegisterRequest;
import com.nexus.user.entity.Role;
import com.nexus.user.entity.User;
import com.nexus.user.entity.UserRole;
import com.nexus.user.entity.UserRoleId;
import com.nexus.user.enums.UserStatus;
import com.nexus.user.mapper.UserMapper;
import com.nexus.user.repository.UserRepository;
import com.nexus.user.repository.UserRoleRepository;
import com.nexus.user.service.AuthService;
import com.nexus.user.service.RoleService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Cài đặt {@link AuthService} — FR-01 (đăng ký) và FR-02 (đăng nhập / đăng xuất / thông tin hiện tại).
 * <p>
 * Nguyên tắc bảo mật:
 * <ul>
 *   <li>Mật khẩu chỉ được lưu dưới dạng băm BCrypt ({@link PasswordEncoder} của {@code nexus-common}).</li>
 *   <li>Sai email và sai mật khẩu trả về cùng một thông báo → không tiết lộ tài khoản nào tồn tại.</li>
 *   <li>Kiểm tra mật khẩu TRƯỚC khi kiểm tra trạng thái tài khoản → không tiết lộ trạng thái
 *       cho người không biết mật khẩu.</li>
 *   <li>Token do {@code TokenService} sinh, chứa userId + email + vai trò.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RoleService roleService;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final OAuth2LoginCodeStore oAuth2LoginCodeStore;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        String username = request.username().trim();
        String roleCode = request.role().trim().toUpperCase(Locale.ROOT);

        // Phòng thủ nhiều lớp: DTO đã chặn bằng @Pattern, service kiểm tra lại để không phụ thuộc tầng web
        if (!RoleService.ROLE_BUYER.equals(roleCode) && !RoleService.ROLE_SELLER.equals(roleCode)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Chỉ được đăng ký với vai trò BUYER hoặc SELLER");
        }

        if (userRepository.existsByEmailAndDeletedAtIsNull(email)) {
            throw new DuplicateResourceException("Người dùng", "email", email);
        }
        if (userRepository.existsByUsernameAndDeletedAtIsNull(username)) {
            throw new DuplicateResourceException("Người dùng", "username", username);
        }

        Role role = roleService.getByCode(roleCode);

        User user = User.builder()
                .email(email)
                .username(username)
                .passwordHash(passwordEncoder.encode(request.password()))
                .fullName(request.fullName().trim())
                .phone(trimToNull(request.phone()))
                .status(UserStatus.ACTIVE)
                .build();
        User saved = userRepository.save(user);

        userRoleRepository.save(UserRole.builder()
                .id(new UserRoleId(saved.getId(), role.getId()))
                .user(saved)
                .role(role)
                .assignedAt(Instant.now())
                .build());

        log.info("Đăng ký thành công tài khoản {} với vai trò {}", email, roleCode);
        eventPublisher.publishEvent(SystemEvent.of("UserRegistered", user.getId(), "Tài khoản mới đã được tạo"));
        return UserMapper.toResponse(saved, List.of(role.getCode()));
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());

        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(AuthServiceImpl::badCredentials);

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw badCredentials();
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Tài khoản " + describe(user.getStatus()) + " nên không thể đăng nhập");
        }

        List<String> roles = roleService.findRoleCodesOfUser(user.getId());
        String accessToken = tokenService.generate(user.getId(), user.getEmail(), roles);

        log.info("Đăng nhập thành công: {} (vai trò: {})", user.getEmail(), roles);
        eventPublisher.publishEvent(SystemEvent.of("UserLoggedIn", user.getId(), "Người dùng đăng nhập thành công"));
        return AuthResponse.of(accessToken, tokenService.ttlSeconds(), UserMapper.toResponse(user, roles));
    }

    @Override
    public void logout(UUID userId) {
        // Hệ thống chạy stateless (xem SecurityConfig: SessionCreationPolicy.STATELESS) nên server
        // KHÔNG giữ phiên đăng nhập: client chỉ cần xoá token đang giữ.
        // Endpoint này tồn tại để đủ hợp đồng FR-02 và là điểm mở rộng sau này
        // (ví dụ: danh sách đen token trong Redis/bảng revoked_tokens, thu hồi theo thiết bị).
        log.debug("Đăng xuất (stateless) — không cần thao tác phía server");
        eventPublisher.publishEvent(SystemEvent.of("UserLoggedOut", userId, "Người dùng đăng xuất thành công"));
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng", userId));

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Tài khoản " + describe(user.getStatus()) + " nên không thể truy cập");
        }

        return UserMapper.toResponse(user, roleService.findRoleCodesOfUser(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse exchangeOAuth2Code(String code) {
        // Mã chỉ dùng được MỘT lần: consume() xoá khỏi kho ngay khi đọc (xem OAuth2LoginCodeStore).
        // Nhờ vậy nếu URL callback bị lộ qua lịch sử trình duyệt/log proxy thì cũng không tái sử dụng được.
        SocialLoginResult result = oAuth2LoginCodeStore.consume(code)
                .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED,
                        "Mã đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại."));

        User user = userRepository.findByIdAndDeletedAtIsNull(result.userId())
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng", result.userId()));

        // Kiểm tra lại trạng thái: tài khoản có thể đã bị Admin khoá trong 60 giây mã còn sống.
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Tài khoản " + describe(user.getStatus()) + " nên không thể đăng nhập");
        }

        if (result.newUser()) {
            eventPublisher.publishEvent(SystemEvent.of("UserRegistered", user.getId(),
                    "Tài khoản mới đã được tạo qua OAuth2"));
        }
        eventPublisher.publishEvent(SystemEvent.of("UserLoggedIn", user.getId(),
                "Người dùng đăng nhập OAuth2 thành công"));
        log.info("Đổi mã OAuth2 thành công: {}", user.getEmail());
        return AuthResponse.of(result.accessToken(), result.expiresInSeconds(),
                UserMapper.toResponse(user, result.roles()));
    }

    @Override
    @Transactional(readOnly = true)
    public void verifyCurrentPassword(UUID userId, String currentPassword) {
        User user = requireActiveUser(userId);
        if (user.getPasswordHash() == null || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Mật khẩu hiện tại không đúng");
        }
    }

    @Override
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = requireActiveUser(userId);
        if (user.getPasswordHash() == null || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Mật khẩu hiện tại không đúng");
        }
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Xác nhận mật khẩu mới không khớp");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Mật khẩu mới không được trùng với mật khẩu hiện tại");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        log.info("Đổi mật khẩu thành công cho người dùng: {}", user.getEmail());
        eventPublisher.publishEvent(SystemEvent.of("UserPasswordChanged", userId,
                "Người dùng đã thay đổi mật khẩu"));
    }

    private User requireActiveUser(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng", userId));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Tài khoản " + describe(user.getStatus()) + " nên không thể thao tác");
        }
        return user;
    }

    /** Email là duy nhất và không phân biệt hoa thường → luôn lưu/tra cứu ở dạng chữ thường. */
    private static String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static BusinessException badCredentials() {
        return new BusinessException(ErrorCode.UNAUTHORIZED, "Email hoặc mật khẩu không đúng");
    }

    private static String describe(UserStatus status) {
        return switch (status) {
            case ACTIVE -> "đang hoạt động";
            case INACTIVE -> "đã bị vô hiệu hoá";
            case BANNED -> "đã bị khoá";
        };
    }
}
