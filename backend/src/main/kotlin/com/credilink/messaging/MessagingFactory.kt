package com.credilink.messaging

import com.credilink.enums.EmailProvider
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.TenantEmailConfigRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.TenantSmsConfigRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.mail.javamail.JavaMailSender
import org.springframework.stereotype.Component
import org.springframework.web.client.RestTemplate
import java.util.UUID

@Component
class MessagingFactory(
    private val platformMailSender: JavaMailSender,
    private val emailConfigRepository: TenantEmailConfigRepository,
    private val smsConfigRepository: TenantSmsConfigRepository,
    private val tenantRepository: TenantRepository,
    private val portfolioRepository: PortfolioRepository,
    private val objectMapper: ObjectMapper,
    private val restTemplate: RestTemplate,
    @Value("\${app.email.provider:smtp}") private val emailProvider: String,
    @Value("\${app.resend.api-key:}") private val resendApiKey: String,
    @Value("\${app.resend.from-address:noreply@repayintel.com}") private val resendFromAddress: String,
    @Value("\${app.resend.from-name:RepayIntel}") private val resendFromName: String
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Returns the platform's email sender (for auth-related / platform→owner comms).
     * Uses Resend if configured, otherwise falls back to SMTP.
     */
    fun platformEmailSender(): EmailSender {
        if (emailProvider.equals("resend", ignoreCase = true) && resendApiKey.isNotBlank()) {
            return ResendEmailSender(resendApiKey, resendFromAddress, resendFromName)
        }
        return SmtpEmailSender(platformMailSender)
    }

    /**
     * Returns the tenant's configured email sender.
     * When platform provider is Resend, always uses Resend (SMTP is blocked on Render).
     * Otherwise checks tenant's custom SMTP config, falling back to platform sender.
     */
    fun tenantEmailSender(tenantId: UUID): EmailSender {
        // If platform is set to Resend, always use it — tenant SMTP won't work on hosts that block port 587
        if (emailProvider.equals("resend", ignoreCase = true) && resendApiKey.isNotBlank()) {
            return ResendEmailSender(resendApiKey, resendFromAddress, resendFromName)
        }

        val config = emailConfigRepository.findByTenantId(tenantId)

        if (config == null || !config.enabled) {
            log.debug("No enabled email config for tenant {}, falling back to platform sender", tenantId)
            return platformEmailSender()
        }

        return try {
            when (config.provider) {
                EmailProvider.RESEND -> {
                    val apiKey = config.resendApiKey
                    if (apiKey.isNullOrBlank()) return platformEmailSender()
                    ResendEmailSender(
                        apiKey = apiKey,
                        defaultFromAddress = config.resendFromAddress ?: config.fromAddress ?: "noreply@repayintel.com",
                        defaultFromName = config.resendFromName ?: config.fromName ?: "RepayIntel"
                    )
                }
                else -> SmtpEmailSender.create(
                    host = config.smtpHost ?: return platformEmailSender(),
                    port = config.smtpPort ?: 587,
                    username = config.smtpUsername ?: return platformEmailSender(),
                    password = config.smtpPassword ?: return platformEmailSender(),
                    fromAddress = config.fromAddress,
                    fromName = config.fromName
                )
            }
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
            objectMapper = objectMapper,
            restTemplate = restTemplate
        )
    }

    /**
     * Resolves branding for a tenant. Falls back to platform defaults if tenant not found.
     */
    fun getTenantBranding(tenantId: UUID): TenantBranding {
        // Try portfolio branding first (from active portfolios for this tenant)
        val portfolios = portfolioRepository.findByTenantId(tenantId)
        val portfolio = portfolios.firstOrNull()
        if (portfolio != null && !portfolio.brandColor.isNullOrBlank()) {
            return TenantBranding(
                orgName = portfolio.name ?: "RepayIntel",
                brandColor = portfolio.brandColor ?: "#18181b",
                logoUrl = portfolio.logoUrl
            )
        }

        // Fallback to tenant branding
        val tenant = tenantRepository.findById(tenantId).orElse(null)
            ?: return TenantBranding.PLATFORM

        return TenantBranding(
            orgName = tenant.name ?: "RepayIntel",
            brandColor = tenant.brandColor,
            logoUrl = tenant.logoUrl
        )
    }

    fun getPortfolioBranding(portfolioId: UUID, tenantId: UUID): TenantBranding {
        val portfolio = portfolioRepository.findById(portfolioId).orElse(null)
        if (portfolio != null) {
            return TenantBranding(
                orgName = portfolio.name ?: "RepayIntel",
                brandColor = portfolio.brandColor ?: "#18181b",
                logoUrl = portfolio.logoUrl
            )
        }
        return getTenantBranding(tenantId)
    }
}
