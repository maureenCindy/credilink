package com.credilink.service

import org.slf4j.LoggerFactory
import org.springframework.mail.javamail.JavaMailSender
import org.springframework.mail.javamail.MimeMessageHelper
import org.springframework.stereotype.Service

@Service
class EmailService(
    private val mailSender: JavaMailSender
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun sendNotificationEmail(to: String, subject: String, body: String) {
        val message = mailSender.createMimeMessage()
        val helper = MimeMessageHelper(message, true, "UTF-8")
        helper.setTo(to)
        helper.setSubject(subject)
        helper.setText(buildHtmlBody(subject, body), true)
        mailSender.send(message)
        log.info("Email sent to {}: {}", to, subject)
    }

    fun sendRepaymentReminder(to: String, investorName: String, loanCode: String, amount: String, dueDate: String) {
        val subject = "Repayment Reminder — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>This is a friendly reminder that a repayment of <strong>$amount</strong> for loan <strong>$loanCode</strong> is due on <strong>$dueDate</strong>.</p>
            <p>Please ensure timely payment to avoid any penalties.</p>
            <p>Thank you,<br/>The RepayIntel Team</p>
        """.trimIndent()
        sendHtmlEmail(to, subject, body)
    }

    fun sendOverdueAlert(to: String, investorName: String, loanCode: String, amount: String, dueDate: String) {
        val subject = "Overdue Payment Alert — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>Your repayment of <strong>$amount</strong> for loan <strong>$loanCode</strong> was due on <strong>$dueDate</strong> and is now <strong>overdue</strong>.</p>
            <p>Please arrange payment at your earliest convenience.</p>
            <p>Thank you,<br/>The RepayIntel Team</p>
        """.trimIndent()
        sendHtmlEmail(to, subject, body)
    }

    fun sendInviteEmail(to: String, userName: String, inviterName: String, orgName: String, inviteLink: String, role: String) {
        val subject = "You're Invited to $orgName — RepayIntel"
        val body = """
            <p>Hi $userName,</p>
            <p><strong>$inviterName</strong> has invited you to join <strong>$orgName</strong> as a <strong>$role</strong> on RepayIntel.</p>
            <p>Click the button below to activate your account:</p>
            <div style="text-align:center;margin:24px 0;">
                <a href="$inviteLink" style="display:inline-block;background-color:#18181b;color:#ffffff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:500;font-size:14px;">
                    Accept Invitation
                </a>
            </div>
            <p style="color:#71717a;font-size:13px;">This invitation expires in 7 days. If you didn't expect this, you can safely ignore this email.</p>
            <p>Best regards,<br/>The RepayIntel Team</p>
        """.trimIndent()
        sendHtmlEmail(to, subject, body)
    }

    fun sendOtpEmail(to: String, userName: String, otpCode: String) {
        val subject = "Your RepayIntel verification code"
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
            <p>Best regards,<br/>The RepayIntel Team</p>
        """.trimIndent()
        sendHtmlEmail(to, subject, body)
    }

    fun sendPaymentConfirmation(to: String, investorName: String, loanCode: String, amount: String) {
        val subject = "Payment Confirmed — $loanCode"
        val body = """
            <p>Dear $investorName,</p>
            <p>We have received and confirmed your payment of <strong>$amount</strong> for loan <strong>$loanCode</strong>.</p>
            <p>Thank you for your prompt payment.</p>
            <p>Best regards,<br/>The RepayIntel Team</p>
        """.trimIndent()
        sendHtmlEmail(to, subject, body)
    }

    private fun sendHtmlEmail(to: String, subject: String, htmlBody: String) {
        val message = mailSender.createMimeMessage()
        val helper = MimeMessageHelper(message, true, "UTF-8")
        helper.setTo(to)
        helper.setSubject(subject)
        helper.setText(buildHtmlBody(subject, htmlBody), true)
        mailSender.send(message)
        log.info("Email sent to {}: {}", to, subject)
    }

    private fun buildHtmlBody(title: String, content: String): String {
        return """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
                <div style="max-width:600px;margin:0 auto;padding:24px;">
                    <div style="background:#ffffff;border-radius:8px;padding:32px;border:1px solid #e4e4e7;">
                        <h2 style="margin:0 0 16px;color:#18181b;font-size:18px;">$title</h2>
                        <div style="color:#3f3f46;font-size:14px;line-height:1.6;">
                            $content
                        </div>
                    </div>
                    <p style="text-align:center;color:#a1a1aa;font-size:12px;margin-top:16px;">
                        RepayIntel — Investment & Loan Management
                    </p>
                </div>
            </body>
            </html>
        """.trimIndent()
    }
}
