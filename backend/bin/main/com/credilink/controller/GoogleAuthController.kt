package com.credilink.controller

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.repository.UserRepository
import com.credilink.service.OtpService
import com.credilink.service.TenantService
import dev.mpofusindie.iam.service.SpiUserResolver
import dev.mpofusindie.iam.service.TokenIssuanceService
import jakarta.servlet.http.Cookie
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.client.RestTemplate

data class GoogleAuthRequest(
    @field:NotBlank val idToken: String
)

data class GoogleTokenResponse(
    val accessToken: String,
    val refreshToken: String = "",
    val expiresIn: Long = 900
)

/**
 * Google OAuth — verify ID token, auto-create account if new user,
 * issue IAM JWT tokens. Unified login/signup via Google.
 */
@RestController
@RequestMapping("/api/v1/auth")
class GoogleAuthController(
    private val userRepository: UserRepository,
    private val tenantService: TenantService,
    private val spiUserResolver: SpiUserResolver,
    private val tokenIssuanceService: TokenIssuanceService,
    @Value("\${app.google.client-id:}") private val googleClientId: String
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val restTemplate = RestTemplate()

    @PostMapping("/google")
    @Transactional
    fun googleAuth(@Valid @RequestBody request: GoogleAuthRequest, response: HttpServletResponse): ResponseEntity<ApiResponse<GoogleTokenResponse>> {
        // Verify Google ID token
        val googleUser = verifyGoogleToken(request.idToken)
            ?: return ResponseEntity.status(401).body(
                ApiResponse(data = null, message = "Invalid Google token", status = 401)
            )

        val email = googleUser.email
        var existingUsers = userRepository.findAllByEmail(email)

        if (existingUsers.isEmpty()) {
            // Auto-create account
            log.info("Auto-creating account for Google user: {}", email)
            tenantService.signup(SignupRequest(
                orgName = "${googleUser.givenName}'s Workspace",
                email = email,
                firstName = googleUser.givenName ?: "User",
                lastName = googleUser.familyName ?: ""
            ), sendOtp = false)
            existingUsers = userRepository.findAllByEmail(email)
        }

        val user = existingUsers.first()

        // Update Google ID if not set
        if (user.googleId == null) {
            user.googleId = googleUser.sub
            userRepository.save(user)
        }

        // Resolve via SPI and issue IAM tokens
        val tenantId = user.tenantId!!
        spiUserResolver.resolveTenantById(tenantId)
        val iamUser = spiUserResolver.resolveUserByTenantAndEmail(tenantId, email)
            ?: return ResponseEntity.status(500).body(
                ApiResponse(data = null, message = "Failed to resolve user", status = 500)
            )

        val tokenPair = tokenIssuanceService.issueTokenPair(iamUser)

        // Set refresh token as httpOnly cookie
        val cookie = Cookie("refresh_token", tokenPair.refreshToken).apply {
            isHttpOnly = true
            secure = false
            path = "/"
            maxAge = 7 * 24 * 60 * 60
            setAttribute("SameSite", "Lax")
        }
        response.addCookie(cookie)

        return ResponseEntity.ok(
            ApiResponse(
                data = GoogleTokenResponse(
                    accessToken = tokenPair.accessToken,
                    refreshToken = tokenPair.refreshToken,
                    expiresIn = tokenPair.expiresIn
                ),
                message = "Success",
                status = 200
            )
        )
    }

    private data class GoogleUserInfo(
        val sub: String,
        val email: String,
        val emailVerified: Boolean = false,
        val givenName: String? = null,
        val familyName: String? = null,
        val picture: String? = null
    )

    private fun verifyGoogleToken(idToken: String): GoogleUserInfo? {
        return try {
            val url = "https://oauth2.googleapis.com/tokeninfo?id_token=$idToken"
            val response = restTemplate.getForObject(url, Map::class.java) ?: return null

            val aud = response["aud"] as? String
            if (googleClientId.isNotBlank() && aud != googleClientId) {
                log.warn("Google token audience mismatch: expected={}, got={}", googleClientId, aud)
                return null
            }

            GoogleUserInfo(
                sub = response["sub"] as? String ?: return null,
                email = response["email"] as? String ?: return null,
                emailVerified = (response["email_verified"] as? String) == "true",
                givenName = response["given_name"] as? String,
                familyName = response["family_name"] as? String,
                picture = response["picture"] as? String
            )
        } catch (e: Exception) {
            log.error("Failed to verify Google token: {}", e.message)
            null
        }
    }
}
