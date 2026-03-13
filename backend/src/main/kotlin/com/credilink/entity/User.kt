package com.credilink.entity

import com.credilink.enums.Role
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "users",
    uniqueConstraints = [UniqueConstraint(columnNames = ["tenant_id", "email"])]
)
class User : TenantAwareBaseEntity() {

    @Column(name = "email", nullable = false, length = 255)
    var email: String? = null

    @Column(name = "first_name", nullable = false, length = 100)
    var firstName: String? = null

    @Column(name = "last_name", nullable = false, length = 100)
    var lastName: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false)
    var role: Role? = null

    @Column(name = "phone", length = 20)
    var phone: String? = null

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    @Column(name = "is_2fa_enabled", nullable = false)
    var is2faEnabled: Boolean = false

    @Column(name = "investor_id")
    var investorId: UUID? = null

    @Column(name = "last_login_at")
    var lastLoginAt: Instant? = null

    @Column(name = "totp_secret", length = 255)
    var totpSecret: String? = null

    @Column(name = "invite_token", length = 255)
    var inviteToken: String? = null

    @Column(name = "invite_token_expires_at")
    var inviteTokenExpiresAt: Instant? = null

    @Column(name = "otp_code", length = 255)
    var otpCode: String? = null

    @Column(name = "otp_expires_at")
    var otpExpiresAt: Instant? = null

    @Column(name = "google_id", length = 255)
    var googleId: String? = null

    @Column(name = "password_reset_token", length = 255)
    var passwordResetToken: String? = null

    @Column(name = "password_reset_token_expires_at")
    var passwordResetTokenExpiresAt: Instant? = null

    @Column(name = "staff_group_id")
    var staffGroupId: UUID? = null

    @Column(name = "status", length = 30)
    var status: String = "Active"

    @Column(name = "status_reason", length = 255)
    var statusReason: String? = null
}
