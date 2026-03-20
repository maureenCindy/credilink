package com.credilink.service

import com.credilink.dto.request.SaveEmailConfigRequest
import com.credilink.dto.request.SaveSmsConfigRequest
import com.credilink.dto.response.EmailConfigResponse
import com.credilink.dto.response.SmsConfigResponse
import com.credilink.entity.TenantEmailConfig
import com.credilink.entity.TenantSmsConfig
import com.credilink.enums.EmailProvider
import com.credilink.messaging.ResendEmailSender
import com.credilink.messaging.SmtpEmailSender
import com.credilink.messaging.WebhookSmsSender
import com.credilink.repository.TenantEmailConfigRepository
import com.credilink.repository.TenantSmsConfigRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.client.RestTemplate
import java.util.UUID

@Service
class CommsConfigService(
    private val emailConfigRepository: TenantEmailConfigRepository,
    private val smsConfigRepository: TenantSmsConfigRepository,
    private val objectMapper: ObjectMapper,
    private val restTemplate: RestTemplate
) {
    private val log = LoggerFactory.getLogger(javaClass)

    // ── Email Config ──

    @Transactional(readOnly = true)
    fun getEmailConfig(tenantId: UUID): EmailConfigResponse? {
        return emailConfigRepository.findByTenantId(tenantId)?.toResponse()
    }

    @Transactional
    fun saveEmailConfig(tenantId: UUID, request: SaveEmailConfigRequest): EmailConfigResponse {
        val config = emailConfigRepository.findByTenantId(tenantId) ?: TenantEmailConfig().apply {
            this.tenantId = tenantId
        }

        config.provider = try { EmailProvider.valueOf(request.provider.uppercase()) } catch (_: Exception) { EmailProvider.SMTP }
        config.smtpHost = request.smtpHost
        config.smtpPort = request.smtpPort
        config.smtpUsername = request.smtpUsername
        if (!request.smtpPassword.isNullOrBlank()) {
            config.smtpPassword = request.smtpPassword
        }
        config.fromAddress = request.fromAddress
        config.fromName = request.fromName
        if (!request.resendApiKey.isNullOrBlank()) {
            config.resendApiKey = request.resendApiKey
        }
        config.resendFromAddress = request.resendFromAddress
        config.resendFromName = request.resendFromName
        config.enabled = request.enabled
        config.verified = false // reset on save; must re-test

        return emailConfigRepository.save(config).toResponse()
    }

    @Transactional
    fun testEmailConfig(tenantId: UUID, testRecipient: String): Boolean {
        val config = emailConfigRepository.findByTenantId(tenantId) ?: return false

        return try {
            val sender = when (config.provider) {
                EmailProvider.RESEND -> {
                    val apiKey = config.resendApiKey ?: return false
                    ResendEmailSender(
                        apiKey = apiKey,
                        defaultFromAddress = config.resendFromAddress ?: config.fromAddress ?: "noreply@repayintel.com",
                        defaultFromName = config.resendFromName ?: config.fromName ?: "RepayIntel"
                    )
                }
                else -> {
                    val smtp = SmtpEmailSender.create(
                        host = config.smtpHost ?: return false,
                        port = config.smtpPort ?: 587,
                        username = config.smtpUsername ?: return false,
                        password = config.smtpPassword ?: return false,
                        fromAddress = config.fromAddress,
                        fromName = config.fromName
                    )
                    if (!smtp.testConnection()) return false
                    smtp
                }
            }

            sender.send(
                to = testRecipient,
                subject = "RepayIntel — Email Configuration Test",
                htmlBody = buildTestEmailHtml()
            )

            config.verified = true
            emailConfigRepository.save(config)
            true
        } catch (e: Exception) {
            log.error("Email config test failed for tenant {}: {}", tenantId, e.message)
            config.verified = false
            emailConfigRepository.save(config)
            false
        }
    }

    @Transactional
    fun deleteEmailConfig(tenantId: UUID) {
        emailConfigRepository.findByTenantId(tenantId)?.let {
            emailConfigRepository.delete(it)
        }
    }

    // ── SMS Config ──

    @Transactional(readOnly = true)
    fun getSmsConfig(tenantId: UUID): SmsConfigResponse? {
        return smsConfigRepository.findByTenantId(tenantId)?.toResponse()
    }

    @Transactional
    fun saveSmsConfig(tenantId: UUID, request: SaveSmsConfigRequest): SmsConfigResponse {
        val config = smsConfigRepository.findByTenantId(tenantId) ?: TenantSmsConfig().apply {
            this.tenantId = tenantId
        }

        config.webhookUrl = request.webhookUrl
        config.httpMethod = request.httpMethod.uppercase()
        config.headers = request.headers
        config.bodyTemplate = request.bodyTemplate
        config.fromName = request.fromName
        config.enabled = request.enabled
        config.verified = false

        return smsConfigRepository.save(config).toResponse()
    }

    @Transactional
    fun testSmsConfig(tenantId: UUID, testPhone: String): Boolean {
        val config = smsConfigRepository.findByTenantId(tenantId) ?: return false

        return try {
            val sender = WebhookSmsSender(
                webhookUrl = config.webhookUrl ?: return false,
                httpMethod = config.httpMethod,
                headerJson = config.headers,
                bodyTemplate = config.bodyTemplate,
                objectMapper = objectMapper,
                restTemplate = restTemplate
            )

            sender.send(testPhone, "RepayIntel SMS test — your SMS configuration is working correctly.")

            config.verified = true
            smsConfigRepository.save(config)
            true
        } catch (e: Exception) {
            log.error("SMS config test failed for tenant {}: {}", tenantId, e.message)
            config.verified = false
            smsConfigRepository.save(config)
            false
        }
    }

    @Transactional
    fun deleteSmsConfig(tenantId: UUID) {
        smsConfigRepository.findByTenantId(tenantId)?.let {
            smsConfigRepository.delete(it)
        }
    }

    // ── Mappers ──

    private fun TenantEmailConfig.toResponse() = EmailConfigResponse(
        id = id.toString(),
        provider = provider.name,
        smtpHost = smtpHost,
        smtpPort = smtpPort,
        smtpUsername = smtpUsername,  // decrypted by converter
        fromAddress = fromAddress,
        fromName = fromName,
        resendFromAddress = resendFromAddress,
        resendFromName = resendFromName,
        enabled = enabled,
        verified = verified,
        createdAt = createdAt,
        updatedAt = updatedAt
    )

    private fun TenantSmsConfig.toResponse() = SmsConfigResponse(
        id = id.toString(),
        webhookUrl = webhookUrl,
        httpMethod = httpMethod,
        headers = headers,  // decrypted by converter
        bodyTemplate = bodyTemplate,
        fromName = fromName,
        enabled = enabled,
        verified = verified,
        createdAt = createdAt,
        updatedAt = updatedAt
    )

    private fun buildTestEmailHtml(): String {
        return """
            <!DOCTYPE html>
            <html>
            <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
            <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
                <div style="max-width:600px;margin:0 auto;padding:24px;">
                    <div style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">
                        <div style="background:#1A4FBB;padding:20px 32px;">
                            <table cellpadding="0" cellspacing="0" border="0" style="display:inline-block;vertical-align:middle;">
                                <tr><td style="background-color:#ffffff;border-radius:6px;width:32px;height:32px;text-align:center;vertical-align:middle;">
                                    <img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iNCAxIDIzIDMwIiBmaWxsPSJub25lIj48bGluZSB4MT0iNiIgeTE9IjMiIHgyPSI2IiB5Mj0iMjkiIHN0cm9rZT0iIzFBNEZCQiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxwYXRoIGQ9Ik0gNiAzIEMgNiAzIDI1IDMgMjUgMTMgQyAyNSAyMiA2IDIyIDYgMjIiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzFBNEZCQiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxsaW5lIHgxPSI2IiB5MT0iMjIiIHgyPSIyNCIgeTI9IjI5IiBzdHJva2U9IiMxQTRGQkIiIHN0cm9rZS13aWR0aD0iMy41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48cG9seWdvbiBmaWxsPSIjMUE0RkJCIiBwb2ludHM9IjI0LDI5IDE4LjUzLDI5LjI0IDIyLjEzLDI4LjI3IDIwLjEzLDI1LjE0Ii8+PC9zdmc+" alt="R" width="22" height="22" style="display:block;margin:5px auto;" />
                                </td></tr>
                            </table>
                            <span style="display:inline-block;vertical-align:middle;margin-left:10px;">
                                <span style="font-size:16px;font-weight:600;color:#ffffff;">Repay</span><span style="font-size:16px;font-weight:600;color:rgba(255,255,255,0.8);font-style:italic;">Intel</span>
                            </span>
                        </div>
                        <div style="padding:32px;color:#3f3f46;font-size:14px;line-height:1.6;">
                            <h2 style="margin:0 0 16px;color:#18181b;font-size:18px;">Email Configuration Test</h2>
                            <p>Your email configuration is working correctly.</p>
                            <p>Emails from your platform will now be sent using these settings.</p>
                        </div>
                        <div style="border-top:1px solid #e4e4e7;padding:16px 32px;text-align:center;">
                            <p style="margin:0;color:#a1a1aa;font-size:12px;">
                                RepayIntel &mdash; Intelligent Repayment Management
                            </p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        """.trimIndent()
    }
}
