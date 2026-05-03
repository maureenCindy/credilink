package com.credilink.entity

import com.credilink.enums.EmailProvider
import com.credilink.security.EncryptionConverter
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "tenant_email_configs")
class TenantEmailConfig : BaseEntity() {

    @Column(name = "tenant_id", nullable = false, unique = true)
    var tenantId: UUID? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "provider", nullable = false)
    var provider: EmailProvider = EmailProvider.SMTP

    @Column(name = "smtp_host", length = 255)
    var smtpHost: String? = null

    @Column(name = "smtp_port")
    var smtpPort: Int? = null

    @Convert(converter = EncryptionConverter::class)
    @Column(name = "smtp_username", length = 500)
    var smtpUsername: String? = null

    @Convert(converter = EncryptionConverter::class)
    @Column(name = "smtp_password", length = 500)
    var smtpPassword: String? = null

    @Column(name = "from_address", length = 255)
    var fromAddress: String? = null

    @Column(name = "from_name", length = 255)
    var fromName: String? = null

    @Convert(converter = EncryptionConverter::class)
    @Column(name = "resend_api_key", length = 500)
    var resendApiKey: String? = null

    @Column(name = "resend_from_address", length = 255)
    var resendFromAddress: String? = null

    @Column(name = "resend_from_name", length = 255)
    var resendFromName: String? = null

    @Column(name = "enabled", nullable = false)
    var enabled: Boolean = false

    @Column(name = "verified", nullable = false)
    var verified: Boolean = false
}
