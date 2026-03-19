package com.credilink.service

import com.credilink.entity.User
import com.credilink.repository.UserRepository
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.security.SecureRandom
import java.time.Instant

@Service
class OtpService(
    private val userRepository: UserRepository,
    private val passwordEncoder: PasswordEncoder,
    @Value("\${app.otp.expiry-seconds:600}") private val otpExpirySeconds: Long,
    private val emailService: EmailService,
    @org.springframework.beans.factory.annotation.Value("\${spring.profiles.active:prod}")
    private val activeProfile: String
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val random = SecureRandom()

    fun generateOtp(): String {
        return String.format("%06d", random.nextInt(1000000))
    }

    val isDevMode: Boolean get() = activeProfile == "dev"

    @Transactional
    fun sendOtp(user: User): String? {
        val otp = generateOtp()
        user.otpCode = passwordEncoder.encode(otp)
        user.otpExpiresAt = Instant.now().plusSeconds(otpExpirySeconds)
        userRepository.save(user)

        if (isDevMode) {
            log.warn("DEV OTP for {}: {}", user.email, otp)
        }

        try {
            emailService.sendOtpEmail(
                to = user.email ?: throw IllegalStateException("User email is required to send OTP"),
                userName = "${user.firstName ?: ""} ${user.lastName ?: ""}".trim().ifEmpty { "there" },
                otpCode = otp
            )
            log.info("OTP sent to {}", user.email)
        } catch (e: Exception) {
            log.error("Failed to send OTP to {}: {}", user.email, e.message)
        }

        // Return OTP in dev mode so it can be shown in the response
        return if (isDevMode) otp else null
    }

    fun verifyOtp(user: User, code: String): Boolean {
        val expiresAt = user.otpExpiresAt
        if (user.otpCode == null || expiresAt == null) return false
        if (expiresAt.isBefore(Instant.now())) return false
        return passwordEncoder.matches(code, user.otpCode)
    }

    @Transactional
    fun clearOtp(user: User) {
        user.otpCode = null
        user.otpExpiresAt = null
        userRepository.save(user)
    }
}
