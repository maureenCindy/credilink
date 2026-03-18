package com.credilink.service

import com.credilink.messaging.MessagingFactory
import com.credilink.messaging.TenantBranding
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import java.util.UUID

@Service
class EmailService(
    private val messagingFactory: MessagingFactory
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
                <span style="display:inline-block;background-color:#f4f4f5;padding:16px 32px;border-radius:8px;font-size:32px;font-weight:700;letter-spacing:8px;color:#18181b;font-family:monospace;">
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
                <a href="$inviteLink" style="display:inline-block;background-color:${b.brandColor};color:#ffffff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:500;font-size:14px;">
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

    // ── Internal send helpers ──

    private fun sendPlatformEmail(to: String, subject: String, htmlContent: String) {
        try {
            val sender = messagingFactory.platformEmailSender()
            sender.send(to, subject, buildHtmlBody(subject, htmlContent, TenantBranding.PLATFORM))
            log.info("Platform email sent to {}: {}", to, subject)
        } catch (e: Exception) {
            log.error("Failed to send platform email to {}: {}", to, e.message)
        }
    }

    private fun sendTenantEmail(tenantId: UUID, to: String, subject: String, htmlContent: String, branding: TenantBranding? = null) {
        try {
            val b = branding ?: messagingFactory.getTenantBranding(tenantId)
            val sender = messagingFactory.tenantEmailSender(tenantId)
            sender.send(to, subject, buildHtmlBody(subject, htmlContent, b))
            log.info("Tenant email sent to {}: {}", to, subject)
        } catch (e: Exception) {
            log.error("Failed to send tenant email to {}: {}", to, e.message)
        }
    }

    private fun buildHtmlBody(title: String, content: String, branding: TenantBranding): String {
        val logoHtml = if (!branding.logoUrl.isNullOrBlank()) {
            """<img src="${branding.logoUrl}" alt="${branding.orgName}" style="max-height:40px;margin-bottom:16px;" />"""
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
                    <div style="background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e4e4e7;">
                        <div style="background:${branding.brandColor};padding:20px 32px;">
                            $logoHtml
                            <h2 style="margin:0;color:#ffffff;font-size:18px;">$title</h2>
                        </div>
                        <div style="padding:32px;color:#3f3f46;font-size:14px;line-height:1.6;">
                            $content
                        </div>
                    </div>
                    <p style="text-align:center;color:#a1a1aa;font-size:12px;margin-top:16px;">
                        ${branding.orgName} — Investment & Loan Management
                    </p>
                </div>
            </body>
            </html>
        """.trimIndent()
    }
}
