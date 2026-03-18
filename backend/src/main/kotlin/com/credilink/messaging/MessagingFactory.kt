package com.credilink.messaging

import com.credilink.repository.TenantEmailConfigRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.TenantSmsConfigRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.mail.javamail.JavaMailSender
import org.springframework.stereotype.Component
import java.util.UUID

@Component
class MessagingFactory(
    private val platformMailSender: JavaMailSender,
    private val emailConfigRepository: TenantEmailConfigRepository,
    private val smsConfigRepository: TenantSmsConfigRepository,
    private val tenantRepository: TenantRepository,
    private val objectMapper: ObjectMapper
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Returns the platform's email sender (for auth-related / platform→owner comms).
     */
    fun platformEmailSender(): EmailSender {
        return SmtpEmailSender(platformMailSender)
    }

    /**
     * Returns the tenant's configured email sender. Falls back to platform sender
     * if tenant config is missing, disabled, or invalid.
     */
    fun tenantEmailSender(tenantId: UUID): EmailSender {
        val config = emailConfigRepository.findByTenantId(tenantId)

        if (config == null || !config.enabled) {
            log.debug("No enabled email config for tenant {}, falling back to platform sender", tenantId)
            return platformEmailSender()
        }

        return try {
            SmtpEmailSender.create(
                host = config.smtpHost ?: return platformEmailSender(),
                port = config.smtpPort ?: 587,
                username = config.smtpUsername ?: return platformEmailSender(),
                password = config.smtpPassword ?: return platformEmailSender(),
                fromAddress = config.fromAddress,
                fromName = config.fromName
            )
        } catch (e: Exception) {
            log.error("Failed to create tenant email sender for {}: {}", tenantId, e.message)
            platformEmailSender()
        }
    }

    /**
     * Returns the tenant's SMS webhook sender, or null if not configured.
     */
    fun tenantSmsSender(tenantId: UUID): WebhookSmsSender? {
        val config = smsConfigRepository.findByTenantId(tenantId)

        if (config == null || !config.enabled || config.webhookUrl.isNullOrBlank()) {
            log.debug("No enabled SMS config for tenant {}", tenantId)
            return null
        }

        return WebhookSmsSender(
            webhookUrl = config.webhookUrl!!,
            httpMethod = config.httpMethod,
            headerJson = config.headers,
            bodyTemplate = config.bodyTemplate,
            objectMapper = objectMapper
        )
    }

    /**
     * Resolves branding for a tenant. Falls back to platform defaults if tenant not found.
     */
    fun getTenantBranding(tenantId: UUID): TenantBranding {
        val tenant = tenantRepository.findById(tenantId).orElse(null)
            ?: return TenantBranding.PLATFORM

        return TenantBranding(
            orgName = tenant.name ?: "RepayIntel",
            brandColor = tenant.brandColor,
            logoUrl = tenant.logoUrl
        )
    }
}
