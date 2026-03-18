package com.credilink.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "app.yoco")
data class YocoProperties(
    val secretKey: String = "",
    val webhookSecret: String = "",
    val apiUrl: String = "https://payments.yoco.com/api"
)
