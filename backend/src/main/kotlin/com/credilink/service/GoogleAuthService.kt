package com.credilink.service

import com.credilink.exception.UnauthorizedException
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

data class GoogleUserInfo(
    val sub: String,       // Google user ID
    val email: String,
    val emailVerified: Boolean,
    val name: String?,
    val givenName: String?,
    val familyName: String?,
    val picture: String?
)

@Service
class GoogleAuthService(
    @Value("\${app.google.client-id:}") private val googleClientId: String,
    private val objectMapper: ObjectMapper
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .build()

    fun verifyIdToken(idToken: String): GoogleUserInfo {
        if (googleClientId.isBlank()) {
            throw UnauthorizedException("Google OAuth is not configured")
        }

        val request = HttpRequest.newBuilder()
            .uri(URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=$idToken"))
            .GET()
            .build()

        val response = httpClient.send(request, HttpResponse.BodyHandlers.ofString())

        if (response.statusCode() != 200) {
            log.warn("Google token verification failed with status {}", response.statusCode())
            throw UnauthorizedException("Invalid Google token")
        }

        val json = objectMapper.readTree(response.body())

        // Verify audience matches our client ID
        val aud = json.get("aud")?.asText()
        if (aud != googleClientId) {
            log.warn("Google token audience mismatch: expected={}, got={}", googleClientId, aud)
            throw UnauthorizedException("Invalid Google token audience")
        }

        return GoogleUserInfo(
            sub = json.get("sub")?.asText() ?: throw UnauthorizedException("Missing Google user ID"),
            email = json.get("email")?.asText() ?: throw UnauthorizedException("Missing email in Google token"),
            emailVerified = json.get("email_verified")?.asText()?.toBoolean() ?: false,
            name = json.get("name")?.asText(),
            givenName = json.get("given_name")?.asText(),
            familyName = json.get("family_name")?.asText(),
            picture = json.get("picture")?.asText()
        )
    }
}
