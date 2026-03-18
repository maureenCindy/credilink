package com.credilink.messaging

/**
 * Abstraction for sending emails. Implementations handle the transport (SMTP, SendGrid, etc.)
 */
interface EmailSender {
    fun send(to: String, subject: String, htmlBody: String, fromAddress: String? = null, fromName: String? = null)
    fun testConnection(): Boolean
}
