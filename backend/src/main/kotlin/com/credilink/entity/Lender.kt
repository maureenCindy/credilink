package com.credilink.entity

import com.credilink.enums.LenderStatus
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "lenders")
@org.hibernate.annotations.SQLRestriction("deleted_at IS NULL")
class Lender : TenantAwareBaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "lender_code", nullable = false, length = 20)
    var lenderCode: String? = null

    @Column(name = "lender_type", nullable = false, length = 20)
    var lenderType: String = "INDIVIDUAL"

    @Column(name = "first_name", nullable = false, length = 100)
    var firstName: String? = null

    @Column(name = "surname", nullable = false, length = 100)
    var surname: String? = null

    @Column(name = "email", length = 255)
    var email: String? = null

    @Column(name = "phone", length = 20)
    var phone: String? = null

    @Column(name = "id_number", length = 50)
    var idNumber: String? = null

    @Column(name = "address", columnDefinition = "TEXT")
    var address: String? = null

    @Column(name = "company_name", length = 255)
    var companyName: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    var status: LenderStatus = LenderStatus.ACTIVE

    @Column(name = "preferred_currency", length = 3)
    var preferredCurrency: String? = "USD"

    @Column(name = "notification_channel", length = 50)
    var notificationChannel: String? = "email"

    @Column(name = "is_sample", nullable = false)
    var isSample: Boolean = false

    @Column(name = "created_by")
    var createdBy: UUID? = null

    @Column(name = "deleted_at")
    var deletedAt: Instant? = null

    @OneToOne(mappedBy = "lender", cascade = [CascadeType.PERSIST, CascadeType.MERGE], orphanRemoval = true, fetch = FetchType.LAZY)
    var nextOfKin: NextOfKin? = null

    @OneToMany(mappedBy = "lender", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val kycDocuments: MutableList<KycDocument> = mutableListOf()

    @OneToMany(mappedBy = "lender", fetch = FetchType.LAZY)
    val loans: MutableList<Loan> = mutableListOf()
}
