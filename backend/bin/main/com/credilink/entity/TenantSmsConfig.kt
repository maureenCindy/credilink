package com.credilink.entity

import com.credilink.security.EncryptionConverter
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "tenant_sms_configs")
class TenantSmsConfig : BaseEntity() {

    @Column(name = "tenant_id", nullable = false, unique = true)
    var tenantId: UUID? = null

    @Column(name = "webhook_url", length = 500)
    var webhookUrl: String? = null

    @Column(name = "http_method", length = 10, nullable = false)
    var httpMethod: String = "POST"

    @Convert(converter = EncryptionConverter::class)
    @Column(name = "headers", columnDefinition = "TEXT")
    var headers: String? = null

    @Column(name = "body_template", columnDefinition = "TEXT")
    var bodyTemplate: String? = null

    @Column(name = "from_name", length = 255)
    var fromName: String? = null

    @Column(name = "enabled", nullable = false)
    var enabled: Boolean = false

    @Column(name = "verified", nullable = false)
    var verified: Boolean = false
}
