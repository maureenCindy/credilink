package com.credilink.security

import io.jsonwebtoken.Claims
import io.jsonwebtoken.ExpiredJwtException
import io.jsonwebtoken.Jwts
import io.jsonwebtoken.security.Keys
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import java.util.Date
import java.util.UUID
import javax.crypto.SecretKey

@Component
class JwtTokenProvider(
    @Value("\${app.jwt.secret}") private val jwtSecret: String,
    @Value("\${app.jwt.expiry-ms}") private val jwtExpiryMs: Long,
    @Value("\${app.jwt.refresh-expiry-ms:604800000}") private val refreshExpiryMs: Long
) {
    private val key: SecretKey by lazy {
        Keys.hmacShaKeyFor(jwtSecret.toByteArray())
    }

    fun generateAccessToken(userId: UUID, tenantId: UUID, email: String, role: String): String {
        val now = Date()
        val expiry = Date(now.time + jwtExpiryMs)
        return Jwts.builder()
            .subject(userId.toString())
            .claim("tenantId", tenantId.toString())
            .claim("email", email)
            .claim("role", role)
            .issuedAt(now)
            .expiration(expiry)
            .signWith(key)
            .compact()
    }

    fun generateRefreshToken(userId: UUID, tenantId: UUID): String {
        val now = Date()
        val expiry = Date(now.time + refreshExpiryMs)
        return Jwts.builder()
            .subject(userId.toString())
            .claim("tenantId", tenantId.toString())
            .claim("type", "refresh")
            .issuedAt(now)
            .expiration(expiry)
            .signWith(key)
            .compact()
    }

    fun validateToken(token: String): Boolean {
        return try {
            getClaims(token)
            true
        } catch (e: Exception) {
            false
        }
    }

    fun getUserIdFromToken(token: String): UUID =
        UUID.fromString(getClaims(token).subject)

    fun getTenantIdFromToken(token: String): UUID =
        UUID.fromString(getClaims(token)["tenantId"] as String)

    fun getRoleFromToken(token: String): String =
        getClaims(token)["role"] as String

    fun getEmailFromToken(token: String): String =
        getClaims(token)["email"] as String

    fun isTokenExpired(token: String): Boolean {
        return try {
            getClaims(token).expiration.before(Date())
        } catch (e: ExpiredJwtException) {
            true
        }
    }

    fun getExpiryMs(): Long = jwtExpiryMs

    private fun getClaims(token: String): Claims =
        Jwts.parser()
            .verifyWith(key)
            .build()
            .parseSignedClaims(token)
            .payload
}
