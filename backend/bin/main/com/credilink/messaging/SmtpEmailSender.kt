package com.credilink.messaging

import org.slf4j.LoggerFactory
import org.springframework.mail.javamail.JavaMailSender
import org.springframework.mail.javamail.JavaMailSenderImpl
import org.springframework.mail.javamail.MimeMessageHelper
import java.util.Properties

class SmtpEmailSender(
    private val mailSender: JavaMailSender,
    private val defaultFromAddress: String? = null,
    private val defaultFromName: String? = null
) : EmailSender {
    private val log = LoggerFactory.getLogger(javaClass)

    override fun send(to: String, subject: String, htmlBody: String, fromAddress: String?, fromName: String?) {
        val message = mailSender.createMimeMessage()
        val helper = MimeMessageHelper(message, true, "UTF-8")
        helper.setTo(to)
        helper.setSubject(subject)
        helper.setText(htmlBody, true)

        val from = fromAddress ?: defaultFromAddress
        val name = fromName ?: defaultFromName
        if (from != null) {
            if (name != null) {
                helper.setFrom(from, name)
            } else {
                helper.setFrom(from)
            }
        }

        mailSender.send(message)
        log.info("SMTP email sent to {}: {}", to, subject)
    }

    override fun testConnection(): Boolean {
        return try {
            if (mailSender is JavaMailSenderImpl) {
                mailSender.testConnection()
            }
            true
        } catch (e: Exception) {
            log.warn("SMTP connection test failed: {}", e.message)
            false
        }
    }

    companion object {
        fun create(host: String, port: Int, username: String, password: String, fromAddress: String?, fromName: String?): SmtpEmailSender {
            val sender = JavaMailSenderImpl().apply {
                this.host = host
                this.port = port
                this.username = username
                this.password = password
                this.javaMailProperties = Properties().apply {
                    put("mail.smtp.auth", "true")
                    put("mail.smtp.starttls.enable", "true")
                    put("mail.smtp.connectiontimeout", "5000")
                    put("mail.smtp.timeout", "5000")
                    put("mail.smtp.writetimeout", "5000")
                }
            }
            return SmtpEmailSender(sender, fromAddress, fromName)
        }
    }
}
