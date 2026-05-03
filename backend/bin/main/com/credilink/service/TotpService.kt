package com.credilink.service

import dev.samstevens.totp.code.CodeGenerator
import dev.samstevens.totp.code.CodeVerifier
import dev.samstevens.totp.code.DefaultCodeGenerator
import dev.samstevens.totp.code.DefaultCodeVerifier
import dev.samstevens.totp.code.HashingAlgorithm
import dev.samstevens.totp.secret.DefaultSecretGenerator
import dev.samstevens.totp.secret.SecretGenerator
import dev.samstevens.totp.time.SystemTimeProvider
import dev.samstevens.totp.time.TimeProvider
import org.springframework.stereotype.Service

@Service
class TotpService {

    private val secretGenerator: SecretGenerator = DefaultSecretGenerator()
    private val timeProvider: TimeProvider = SystemTimeProvider()
    private val codeGenerator: CodeGenerator = DefaultCodeGenerator(HashingAlgorithm.SHA1)
    private val codeVerifier: CodeVerifier = DefaultCodeVerifier(codeGenerator, timeProvider)

    fun generateSecret(): String {
        return secretGenerator.generate()
    }

    fun generateQrCodeUri(secret: String, email: String, issuer: String = "CrediLink"): String {
        return "otpauth://totp/$issuer:$email?secret=$secret&issuer=$issuer&algorithm=SHA1&digits=6&period=30"
    }

    fun verifyCode(secret: String, code: String): Boolean {
        return codeVerifier.isValidCode(secret, code)
    }
}
