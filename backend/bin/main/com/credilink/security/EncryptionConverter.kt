package com.credilink.security

import jakarta.persistence.AttributeConverter
import jakarta.persistence.Converter
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import java.security.SecureRandom

@Converter
@Component
class EncryptionConverter(
    @Value("\${app.encryption.key:defaultKeyForDevOnly1234567890ab}") private val encryptionKey: String
) : AttributeConverter<String?, String?> {

    private val algorithm = "AES/GCM/NoPadding"
    private val gcmTagLength = 128
    private val ivLength = 12

    private val keySpec: SecretKeySpec by lazy {
        val keyBytes = encryptionKey.toByteArray().copyOf(32) // Ensure 256-bit key
        SecretKeySpec(keyBytes, "AES")
    }

    override fun convertToDatabaseColumn(attribute: String?): String? {
        if (attribute == null) return null
        return try {
            val iv = ByteArray(ivLength)
            SecureRandom().nextBytes(iv)
            val cipher = Cipher.getInstance(algorithm)
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, GCMParameterSpec(gcmTagLength, iv))
            val encrypted = cipher.doFinal(attribute.toByteArray())
            val combined = iv + encrypted
            Base64.getEncoder().encodeToString(combined)
        } catch (e: Exception) {
            throw RuntimeException("Error encrypting data", e)
        }
    }

    override fun convertToEntityAttribute(dbData: String?): String? {
        if (dbData == null) return null
        return try {
            val decoded = Base64.getDecoder().decode(dbData)
            val iv = decoded.copyOfRange(0, ivLength)
            val encrypted = decoded.copyOfRange(ivLength, decoded.size)
            val cipher = Cipher.getInstance(algorithm)
            cipher.init(Cipher.DECRYPT_MODE, keySpec, GCMParameterSpec(gcmTagLength, iv))
            String(cipher.doFinal(encrypted))
        } catch (e: Exception) {
            throw RuntimeException("Error decrypting data", e)
        }
    }
}
