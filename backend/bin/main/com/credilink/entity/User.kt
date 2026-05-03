package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant

@Entity(name = "AppUser")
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

    @Column(name = "phone", length = 20)
    var phone: String? = null

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    @Column(name = "is_2fa_enabled", nullable = false)
    var is2faEnabled: Boolean = false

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

    @Column(name = "status", length = 30)
    var status: String = "Active"

    @Column(name = "external_id", length = 255)
    var externalId: String? = null

    @Column(name = "auth_provider", length = 50)
    var authProvider: String = "otp"

    // ── Financial profile (affordability calculations) ──

    @Column(name = "income_currency", length = 3)
    var incomeCurrency: String = "USD"

    @Column(name = "monthly_income", precision = 18, scale = 2)
    var monthlyIncome: java.math.BigDecimal? = null

    @Column(name = "monthly_expenses", precision = 18, scale = 2)
    var monthlyExpenses: java.math.BigDecimal? = null

    @Column(name = "safe_installment_ratio", precision = 5, scale = 4)
    var safeInstallmentRatio: java.math.BigDecimal? = java.math.BigDecimal("0.25")
}
