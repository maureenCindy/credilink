package com.credilink.messaging

import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.http.HttpEntity
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.web.client.RestTemplate

/**
 * Sends SMS via a generic HTTP webhook. The owner configures:
 * - webhookUrl: the endpoint to call
 * - httpMethod: POST or GET
 * - headers: JSON object of HTTP headers (e.g. auth keys)
 * - bodyTemplate: JSON string with {{phone}} and {{message}} placeholders
 */
class WebhookSmsSender(
    private val webhookUrl: String,
    private val httpMethod: String = "POST",
    private val headerJson: String? = null,
    private val bodyTemplate: String? = null,
    private val objectMapper: ObjectMapper = ObjectMapper(),
    private val restTemplate: RestTemplate = RestTemplate()
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun send(phone: String, message: String) {
        val headers = HttpHeaders().apply {
            contentType = MediaType.APPLICATION_JSON
        }

        // Merge custom headers
        if (!headerJson.isNullOrBlank()) {
            try {
                val customHeaders = objectMapper.readValue(headerJson, Map::class.java)
                @Suppress("UNCHECKED_CAST")
                (customHeaders as Map<String, String>).forEach { (k, v) -> headers.set(k, v) }
            } catch (e: Exception) {
                log.warn("Failed to parse custom SMS headers: {}", e.message)
            }
        }

        val body = bodyTemplate
            ?.replace("{{phone}}", phone)
            ?.replace("{{message}}", message)
            ?: """{"to":"$phone","message":"$message"}"""

        val entity = HttpEntity(body, headers)

        try {
            if (httpMethod.uppercase() == "GET") {
                // For GET, append params to URL (less common for SMS)
                val url = "$webhookUrl?phone=${java.net.URLEncoder.encode(phone, "UTF-8")}&message=${java.net.URLEncoder.encode(message, "UTF-8")}"
                restTemplate.getForEntity(url, String::class.java)
            } else {
                restTemplate.postForEntity(webhookUrl, entity, String::class.java)
            }
            log.info("SMS webhook sent to {}", phone)
        } catch (e: Exception) {
            log.error("Failed to send SMS via webhook to {}: {}", phone, e.message)
            throw e
        }
    }

    fun testConnection(): Boolean {
        return try {
            // Send a lightweight HEAD/GET to check the URL is reachable
            restTemplate.headForHeaders(webhookUrl)
            true
        } catch (e: Exception) {
            log.warn("SMS webhook test failed for {}: {}", webhookUrl, e.message)
            false
        }
    }
}
