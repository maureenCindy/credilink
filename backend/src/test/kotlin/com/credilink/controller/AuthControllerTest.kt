package com.credilink.controller

import com.credilink.dto.request.LoginRequest
import com.credilink.dto.request.RefreshTokenRequest
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.TenantSummaryResponse
import com.credilink.dto.response.UserResponse
import com.credilink.security.CustomUserDetailsService
import com.credilink.security.JwtTokenProvider
import com.credilink.service.AuthService
import com.fasterxml.jackson.databind.ObjectMapper
import com.ninjasquad.springmockk.MockkBean
import io.mockk.every
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post

@WebMvcTest(AuthController::class)
@AutoConfigureMockMvc(addFilters = false)
class AuthControllerTest {

    @Autowired
    lateinit var mockMvc: MockMvc

    @Autowired
    lateinit var objectMapper: ObjectMapper

    @MockkBean
    lateinit var authService: AuthService

    @MockkBean
    lateinit var jwtTokenProvider: JwtTokenProvider

    @MockkBean
    lateinit var customUserDetailsService: CustomUserDetailsService

    private fun createAuthResponse(): AuthResponse {
        return AuthResponse(
            accessToken = "access-token",
            refreshToken = "refresh-token",
            expiresIn = 3600000L,
            user = UserResponse(
                id = "user-id",
                email = "test@example.com",
                firstName = "John",
                lastName = "Doe",
                role = "OWNER",
                phone = null,
                isActive = true,
                is2faEnabled = false,
                tenantId = "tenant-id",
                lastLoginAt = null
            ),
            tenant = TenantSummaryResponse(
                id = "tenant-id",
                name = "Test Org",
                slug = "test-org",
                subscriptionTier = "STARTER"
            )
        )
    }

    @Test
    fun `POST login with valid credentials returns 200 with AuthResponse`() {
        val request = LoginRequest(email = "test@example.com", password = "password123")
        every { authService.login(any()) } returns createAuthResponse()

        mockMvc.post("/api/v1/auth/login") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.data.accessToken") { value("access-token") }
            jsonPath("$.data.refreshToken") { value("refresh-token") }
            jsonPath("$.data.user.email") { value("test@example.com") }
            jsonPath("$.message") { value("Login successful") }
            jsonPath("$.status") { value(200) }
        }
    }

    @Test
    fun `POST login with blank email returns 400`() {
        val invalidBody = LoginRequest(email = "", password = "password123")

        mockMvc.post("/api/v1/auth/login") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(invalidBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `POST login with blank password returns 400`() {
        val invalidBody = LoginRequest(email = "test@example.com", password = "")

        mockMvc.post("/api/v1/auth/login") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(invalidBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `POST refresh with valid token returns 200`() {
        val request = RefreshTokenRequest(refreshToken = "valid-refresh-token")
        every { authService.refresh("valid-refresh-token") } returns createAuthResponse()

        mockMvc.post("/api/v1/auth/refresh") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.data.accessToken") { value("access-token") }
            jsonPath("$.message") { value("Token refreshed") }
        }
    }
}
