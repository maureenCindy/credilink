package com.credilink.messaging

import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

class ResendEmailSender(
    private val apiKey: String,
    private val defaultFromAddress: String = "noreply@repayintel.com",
    private val defaultFromName: String = "RepayIntel"
) : EmailSender {
    private val log = LoggerFactory.getLogger(javaClass)
    private val httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build()
    private val objectMapper = ObjectMapper()

    override fun send(to: String, subject: String, htmlBody: String, fromAddress: String?, fromName: String?) {
        val from = buildFromString(fromAddress ?: defaultFromAddress, fromName ?: defaultFromName)

        val payload = mapOf(
            "from" to from,
            "to" to listOf(to),
            "subject" to subject,
            "html" to htmlBody
        )

        val request = HttpRequest.newBuilder()
            .uri(URI.create("https://api.resend.com/emails"))
            .header("Authorization", "Bearer $apiKey")
            .header("Content-Type", "application/json")
            .timeout(Duration.ofSeconds(15))
            .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
            .build()

        var lastException: Exception? = null
        for (attempt in 1..2) {
            try {
                val response = httpClient.send(request, HttpResponse.BodyHandlers.ofString())
                if (response.statusCode() in 200..299) {
                    log.info("Resend email sent to {}: {}", to, subject)
                    return
                } else {
                    log.error("Resend API error ({}): {}", response.statusCode(), response.body())
                    throw RuntimeException("Resend API error: ${response.statusCode()} - ${response.body()}")
                }
            } catch (e: java.net.http.HttpConnectTimeoutException) {
                log.warn("Resend connect timeout (attempt {}/2): {}", attempt, e.message)
                lastException = e
            } catch (e: java.net.http.HttpTimeoutException) {
                log.warn("Resend request timeout (attempt {}/2): {}", attempt, e.message)
                lastException = e
            }
        }
        throw lastException ?: RuntimeException("Resend email send failed")
    }

    override fun testConnection(): Boolean {
        return try {
            val request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.resend.com/domains"))
                .header("Authorization", "Bearer $apiKey")
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build()

            val response = httpClient.send(request, HttpResponse.BodyHandlers.ofString())
            response.statusCode() in 200..299
        } catch (e: Exception) {
            log.warn("Resend connection test failed: {}", e.message)
            false
        }
    }

    private fun buildFromString(address: String, name: String): String {
        return if (name.isNotBlank()) "$name <$address>" else address
    }
}
