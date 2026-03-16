package com.credilink.entity

import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "investor_payment_methods")
class InvestorPaymentMethod : TenantAwareBaseEntity() {

    @Column(name = "investor_id", nullable = false)
    var investorId: UUID? = null

    @Column(name = "method", nullable = false, length = 20)
    var method: String? = null

    @Column(name = "label", nullable = false, length = 100)
    var label: String? = null

    @Column(name = "account_name", length = 255)
    var accountName: String? = null

    @Convert(converter = com.credilink.security.EncryptionConverter::class)
    @Column(name = "account_number", length = 500)
    var accountNumber: String? = null

    @Column(name = "bank_name", length = 100)
    var bankName: String? = null

    @Column(name = "branch_code", length = 20)
    var branchCode: String? = null

    @Column(name = "mobile_provider", length = 50)
    var mobileProvider: String? = null

    @Column(name = "currency", nullable = false, length = 3)
    var currency: String = "KES"

    @Column(name = "is_default", nullable = false)
    var isDefault: Boolean = false
}
