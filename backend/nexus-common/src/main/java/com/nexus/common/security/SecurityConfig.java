package com.nexus.common.security;

import com.nexus.common.api.ApiError;
import com.nexus.common.api.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Cấu hình bảo mật dùng chung cho toàn hệ thống.
 * <ul>
 *   <li>API không trạng thái (stateless) — xác thực bằng Bearer token (FR-02).</li>
 *   <li>Chỉ {@code /api/v1/auth/**}, tài liệu API và health check là công khai.</li>
 *   <li>Mọi lỗi xác thực/phân quyền trả về đúng hợp đồng {@link ApiError}.</li>
 * </ul>
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public TokenAuthenticationFilter tokenAuthenticationFilter(TokenService tokenService) {
        return new TokenAuthenticationFilter(tokenService);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${nexus.security.cors.allowed-origins:http://localhost:3000,http://localhost:5173}") String allowedOrigins) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(Arrays.stream(allowedOrigins.split(",")).map(s -> s.trim()).toList());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(List.of("Location"));
        configuration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   TokenAuthenticationFilter tokenAuthenticationFilter,
                                                   ObjectMapper objectMapper) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login").permitAll()
                        // Quên mật khẩu: người dùng chưa/không thể đăng nhập nên phải công khai.
                        // Chính mã đặt lại (dùng một lần, có hạn) là bằng chứng xác thực ở bước 2.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password").permitAll()
                        // Luồng Google OAuth2: client chưa có token nên phải công khai.
                        // (Chain riêng của OAuth2 được ưu tiên hơn và đã khớp các URL này;
                        //  các dòng dưới là lớp phòng thủ thứ hai nếu chain đó không được bật.)
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/oauth2/exchange").permitAll()
                        .requestMatchers("/oauth2/**", "/login/oauth2/**").permitAll()
                        // Catalog: khách CHƯA đăng nhập được xem sản phẩm/danh mục/đánh giá.
                        // Chỉ mở GET — mọi thao tác ghi (POST/PUT/PATCH/DELETE) vẫn phải xác thực.
                        // Đây là mở ở tầng filter; controller còn @PreAuthorize riêng (xem
                        // CatalogQueryController) nên phải sửa cả hai, nếu không sẽ vẫn 401.
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/catalog/products",
                                "/api/v1/catalog/products/*",
                                "/api/v1/catalog/products/*/reviews",
                                "/api/v1/catalog/products/*/reviews/summary",
                                "/api/v1/catalog/products/*/skus",
                                "/api/v1/catalog/categories").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) -> writeError(response, objectMapper,
                                ErrorCode.UNAUTHORIZED, "Chưa xác thực hoặc token không hợp lệ", request))
                        .accessDeniedHandler((request, response, ex) -> writeError(response, objectMapper,
                                ErrorCode.FORBIDDEN, "Bạn không có quyền truy cập tài nguyên này", request)))
                .addFilterBefore(tokenAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private static void writeError(HttpServletResponse response, ObjectMapper objectMapper,
                                   ErrorCode code, String message, HttpServletRequest request) throws IOException {
        response.setStatus(code.status().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getOutputStream(),
                ApiError.of(code, message, request.getRequestURI()));
    }
}
