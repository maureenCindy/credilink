package com.credilink.service

import com.credilink.messaging.MessagingFactory
import com.credilink.messaging.TenantBranding
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import java.util.UUID

@Service
class EmailService(
    private val messagingFactory: MessagingFactory,
    @Value("\${app.contact.recipient:support@repayintel.com}") private val contactRecipient: String
) {
    private val log = LoggerFactory.getLogger(javaClass)

    // ── Platform-level emails (auth, OTP, system alerts) ──

    fun sendOtpEmail(to: String, userName: String, otpCode: String) {
        val b = TenantBranding.PLATFORM
        val subject = "Your ${b.orgName} verification code"
        val body = """
            <p>Hi $userName,</p>
            <p>Your verification code is:</p>
            <div style="text-align:center;margin:24px 0;">
                <span style="display:inline-block;background-color:#EEF2F9;padding:16px 32px;border-radius:10px;font-size:32px;font-weight:700;letter-spacing:8px;color:#1A4FBB;font-family:monospace;border:1px solid #D6E0F0;">
                    $otpCode
                </span>
            </div>
            <p>This code expires in <strong>10 minutes</strong>.</p>
            <p style="color:#71717a;font-size:13px;">If you didn't request this code, you can safely ignore this email.</p>
            <p>Best regards,<br/>The ${b.orgName} Team</p>
        """.trimIndent()
        sendPlatformEmail(to, subject, body)
    }

    // ── Tenant-level emails (investor/staff comms) ──

    fun sendNotificationEmail(tenantId: UUID, to: String, subject: String, body: String) {
        sendTenantEmail(tenantId, to, subject, body)
    }

    fun sendRepaymentReminder(tenantId: UUID, to: String, investorName: String, loanCode: String, amount: String, dueDate: String) {
        val b = messagingFactory.getTenantBranding(tenantId)
        val subject = "Repayment Reminder — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>This is a friendly reminder that a repayment of <strong>$amount</strong> for loan <strong>$loanCode</strong> is due on <strong>$dueDate</strong>.</p>
            <p>Please ensure timely payment to avoid any penalties.</p>
            <p>Thank you,<br/>The ${b.orgName} Team</p>
        """.trimIndent()
        sendTenantEmail(tenantId, to, subject, body, b)
    }

    fun sendOverdueAlert(tenantId: UUID, to: String, investorName: String, loanCode: String, amount: String, dueDate: String) {
        val b = messagingFactory.getTenantBranding(tenantId)
        val subject = "Overdue Payment Alert — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>Your repayment of <strong>$amount</strong> for loan <strong>$loanCode</strong> was due on <strong>$dueDate</strong> and is now <strong>overdue</strong>.</p>
            <p>Please arrange payment at your earliest convenience.</p>
            <p>Thank you,<br/>The ${b.orgName} Team</p>
        """.trimIndent()
        sendTenantEmail(tenantId, to, subject, body, b)
    }

    fun sendInviteEmail(tenantId: UUID, to: String, userName: String, inviterName: String, orgName: String, inviteLink: String, role: String) {
        val b = messagingFactory.getTenantBranding(tenantId)
        val subject = "You're Invited to $orgName"
        val body = """
            <p>Hi $userName,</p>
            <p><strong>$inviterName</strong> has invited you to join <strong>$orgName</strong> as a <strong>$role</strong>.</p>
            <p>Click the button below to activate your account:</p>
            <div style="text-align:center;margin:24px 0;">
                <a href="$inviteLink" style="display:inline-block;background-color:${b.brandColor};color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
                    Accept Invitation
                </a>
            </div>
            <p style="color:#71717a;font-size:13px;">This invitation expires in 7 days. If you didn't expect this, you can safely ignore this email.</p>
            <p>Best regards,<br/>The ${b.orgName} Team</p>
        """.trimIndent()
        sendTenantEmail(tenantId, to, subject, body, b)
    }

    fun sendPaymentConfirmation(tenantId: UUID, to: String, investorName: String, loanCode: String, amount: String) {
        val b = messagingFactory.getTenantBranding(tenantId)
        val subject = "Payment Confirmed — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>We have received and confirmed your payment of <strong>$amount</strong> for loan <strong>$loanCode</strong>.</p>
            <p>Thank you for your prompt payment.</p>
            <p>Best regards,<br/>The ${b.orgName} Team</p>
        """.trimIndent()
        sendTenantEmail(tenantId, to, subject, body, b)
    }

    // ── Public contact form ──

    fun sendContactEmail(name: String, email: String, company: String?, message: String) {
        val b = TenantBranding.PLATFORM
        val subject = "New Contact Form Submission — $name"
        val companyLine = if (!company.isNullOrBlank()) "<p><strong>Company:</strong> $company</p>" else ""
        val body = """
            <p><strong>From:</strong> $name &lt;$email&gt;</p>
            $companyLine
            <p><strong>Message:</strong></p>
            <div style="background:#EEF2F9;padding:16px;border-radius:10px;white-space:pre-wrap;font-size:14px;color:#3f3f46;border:1px solid #D6E0F0;">$message</div>
            <p style="color:#71717a;font-size:12px;margin-top:24px;">Reply directly to this email to respond to $name at $email.</p>
        """.trimIndent()

        try {
            val sender = messagingFactory.platformEmailSender()
            sender.send(contactRecipient, subject, buildHtmlBody(body, b), email, name)
            log.info("Contact form email sent from {} to {}", email, contactRecipient)
        } catch (e: Exception) {
            log.error("Failed to send contact form email from {}: {}", email, e.message)
            throw e
        }
    }

    // ── Internal send helpers ──

    private fun sendPlatformEmail(to: String, subject: String, htmlContent: String) {
        try {
            val sender = messagingFactory.platformEmailSender()
            sender.send(to, subject, buildHtmlBody(htmlContent, TenantBranding.PLATFORM))
            log.info("Platform email sent to {}: {}", to, subject)
        } catch (e: Exception) {
            log.error("Failed to send platform email to {}: {}", to, e.message)
        }
    }

    private fun sendTenantEmail(tenantId: UUID, to: String, subject: String, htmlContent: String, branding: TenantBranding? = null) {
        try {
            val b = branding ?: messagingFactory.getTenantBranding(tenantId)
            val sender = messagingFactory.tenantEmailSender(tenantId)
            sender.send(to, subject, buildHtmlBody(htmlContent, b))
            log.info("Tenant email sent to {}: {}", to, subject)
        } catch (e: Exception) {
            log.error("Failed to send tenant email to {}: {}", to, e.message)
        }
    }

    companion object {
        private const val R_MARK_BASE64 = "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iNCAxIDIzIDMwIiBmaWxsPSJub25lIj48bGluZSB4MT0iNiIgeTE9IjMiIHgyPSI2IiB5Mj0iMjkiIHN0cm9rZT0iIzFBNEZCQiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxwYXRoIGQ9Ik0gNiAzIEMgNiAzIDI1IDMgMjUgMTMgQyAyNSAyMiA2IDIyIDYgMjIiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzFBNEZCQiIgc3Ryb2tlLXdpZHRoPSIzLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxsaW5lIHgxPSI2IiB5MT0iMjIiIHgyPSIyNCIgeTI9IjI5IiBzdHJva2U9IiMxQTRGQkIiIHN0cm9rZS13aWR0aD0iMy41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48cG9seWdvbiBmaWxsPSIjMUE0RkJCIiBwb2ludHM9IjI0LDI5IDE4LjUzLDI5LjI0IDIyLjEzLDI4LjI3IDIwLjEzLDI1LjE0Ii8+PC9zdmc+"
    }

    private fun buildHtmlBody(content: String, branding: TenantBranding): String {
        val logoHtml = if (!branding.logoUrl.isNullOrBlank()) {
            """<img src="${branding.logoUrl}" alt="${branding.orgName}" style="max-height:40px;" />"""
        } else {
            """
            <table cellpadding="0" cellspacing="0" border="0" style="display:inline-block;vertical-align:middle;">
                <tr><td style="background-color:#ffffff;border-radius:6px;width:32px;height:32px;text-align:center;vertical-align:middle;">
                    <img src="data:image/svg+xml;base64,$R_MARK_BASE64" alt="R" width="22" height="22" style="display:block;margin:5px auto;" />
                </td></tr>
            </table>
            """.trimIndent()
        }

        val brandNameHtml = if (branding.logoUrl.isNullOrBlank()) {
            """
            <span style="display:inline-block;vertical-align:middle;margin-left:10px;">
                <span style="font-size:16px;font-weight:600;color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">Repay</span><span style="font-size:16px;font-weight:600;color:rgba(255,255,255,0.8);font-style:italic;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">Intel</span>
            </span>
            """.trimIndent()
        } else {
            ""
        }

        return """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
                <div style="max-width:600px;margin:0 auto;padding:24px;">
                    <div style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">
                        <div style="background:${branding.brandColor};padding:20px 32px;">
                            $logoHtml
                            $brandNameHtml
                        </div>
                        <div style="padding:32px;color:#3f3f46;font-size:14px;line-height:1.6;">
                            $content
                        </div>
                        <div style="border-top:1px solid #e4e4e7;padding:16px 32px;text-align:center;">
                            <p style="margin:0;color:#a1a1aa;font-size:12px;">
                                ${branding.orgName} &mdash; Intelligent Repayment Management
                            </p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        """.trimIndent()
    }
}
