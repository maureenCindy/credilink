package com.credilink.entity

import com.credilink.enums.LenderStatus
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(
    name = "investors",
    uniqueConstraints = [UniqueConstraint(columnNames = ["tenant_id", "investor_code"])]
)
class Lender : TenantAwareBaseEntity() {

    @Column(name = "investor_code", nullable = false, length = 20)
    var lenderCode: String? = null

    @Column(name = "surname", nullable = false, length = 100)
    var surname: String? = null

    @Column(name = "first_name", nullable = false, length = 100)
    var firstName: String? = null

    @Column(name = "national_id", length = 50)
    var nationalId: String? = null

    @Column(name = "email", nullable = false, length = 255)
    var email: String? = null

    @Column(name = "phone", nullable = false, length = 20)
    var phone: String? = null

    @Column(name = "physical_address", columnDefinition = "TEXT")
    var physicalAddress: String? = null

    /** Comma-separated currency codes, e.g. "KES,USD" */
    @Column(name = "preferred_currencies", nullable = false, columnDefinition = "TEXT")
    var preferredCurrencies: String = "KES"

    /** Comma-separated channel codes, e.g. "EMAIL,SMS" */
    @Column(name = "preferred_channels", nullable = false, columnDefinition = "TEXT")
    var preferredChannels: String = "EMAIL"

    @Column(name = "bank_name", length = 100)
    var bankName: String? = null

    @Convert(converter = com.credilink.security.EncryptionConverter::class)
    @Column(name = "bank_account_number", length = 500)
    var bankAccountNumber: String? = null

    @Column(name = "bank_branch_code", length = 20)
    var bankBranchCode: String? = null

    @Column(name = "tax_id", length = 50)
    var taxId: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    var status: LenderStatus = LenderStatus.ACTIVE

    @Column(name = "created_by")
    var createdBy: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id")
    var portfolio: Portfolio? = null

    @Column(name = "is_sample", nullable = false)
    var isSample: Boolean = false

    @OneToOne(mappedBy = "lender", cascade = [CascadeType.PERSIST, CascadeType.MERGE], orphanRemoval = true, fetch = FetchType.LAZY)
    var nextOfKin: NextOfKin? = null

    @OneToMany(mappedBy = "lender", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val kycDocuments: MutableList<KycDocument> = mutableListOf()

    @OneToMany(mappedBy = "lender", fetch = FetchType.LAZY)
    val loans: MutableList<Loan> = mutableListOf()
}
