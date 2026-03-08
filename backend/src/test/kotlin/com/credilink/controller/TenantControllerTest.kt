package com.credilink.controller

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.TenantResponse
import com.credilink.dto.response.TenantSummaryResponse
import com.credilink.dto.response.UserResponse
import com.credilink.security.CustomUserDetails
import com.credilink.security.CustomUserDetailsService
import com.credilink.security.JwtTokenProvider
import com.credilink.service.TenantService
import com.fasterxml.jackson.databind.ObjectMapper
import com.ninjasquad.springmockk.MockkBean
import io.mockk.every
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest
import org.springframework.http.MediaType
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.util.*

@WebMvcTest(TenantController::class)
@AutoConfigureMockMvc(addFilters = false)
class TenantControllerTest {

    @Autowired
    lateinit var mockMvc: MockMvc

    @Autowired
    lateinit var objectMapper: ObjectMapper

    @MockkBean
    lateinit var tenantService: TenantService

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
                email = "owner@acme.com",
                firstName = "Jane",
                lastName = "Smith",
                role = "OWNER",
                phone = null,
                isActive = true,
                is2faEnabled = false,
                tenantId = "tenant-id",
                lastLoginAt = null
            ),
            tenant = TenantSummaryResponse(
                id = "tenant-id",
                name = "Acme Corp",
                slug = "acme-corp",
                subscriptionTier = "STARTER"
            )
        )
    }

    @Test
    fun `POST signup with valid data returns 201`() {
        val request = SignupRequest(
            orgName = "Acme Corp",
            email = "owner@acme.com",
            password = "password123",
            firstName = "Jane",
            lastName = "Smith"
        )

        every { tenantService.signup(any()) } returns createAuthResponse()

        mockMvc.post("/api/v1/tenants/signup") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.data.accessToken") { value("access-token") }
            jsonPath("$.message") { value("Organization registered successfully") }
            jsonPath("$.status") { value(201) }
        }
    }

    @Test
    fun `POST signup with blank email returns 400`() {
        val request = SignupRequest(
            orgName = "Acme Corp",
            email = "",
            password = "password123",
            firstName = "Jane",
            lastName = "Smith"
        )

        mockMvc.post("/api/v1/tenants/signup") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET me with authenticated user returns 200`() {
        val tenantId = UUID.randomUUID()
        val userId = UUID.randomUUID()

        val tenantResponse = TenantResponse(
            id = tenantId.toString(),
            name = "Acme Corp",
            slug = "acme-corp",
            subscriptionTier = "STARTER",
            status = "ACTIVE",
            createdAt = "2025-01-01T00:00:00Z"
        )

        every { tenantService.getTenant(tenantId) } returns tenantResponse

        val userDetails = CustomUserDetails(
            id = userId,
            tenantId = tenantId,
            email = "owner@acme.com",
            passwordHash = "encoded",
            role = "OWNER",
            isActive = true
        )

        mockMvc.get("/api/v1/tenants/me") {
            with(user(userDetails))
        }.andExpect {
            status { isOk() }
            jsonPath("$.data.name") { value("Acme Corp") }
            jsonPath("$.data.slug") { value("acme-corp") }
        }
    }

    @Test
    fun `GET me without auth returns 500 since principal is null`() {
        // With addFilters=false, Spring Security filters are bypassed,
        // so the request reaches the controller with no authentication.
        // The @AuthenticationPrincipal resolves to null, causing a
        // NullPointerException when accessing user.tenantId.
        // The GlobalExceptionHandler catches it and returns 500.
        mockMvc.get("/api/v1/tenants/me")
            .andExpect {
                status { isInternalServerError() }
            }
    }
}
