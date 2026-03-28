package com.credilink.entity

import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import jakarta.persistence.*
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "loans")
class Loan : TenantAwareBaseEntity() {

    @Column(name = "loan_code", nullable = false, length = 20)
    var loanCode: String? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "investor_id", nullable = false)
    var lender: Lender? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_model", nullable = false)
    var interestModel: InterestModel? = null

    @Column(name = "currency", nullable = false, length = 3)
    var currency: String? = null

    @Column(name = "proceeds", nullable = false, precision = 18, scale = 2)
    var proceeds: BigDecimal? = null

    @Column(name = "principal_amount", nullable = false, precision = 18, scale = 2)
    var principalAmount: BigDecimal? = null

    @Column(name = "interest_rate", nullable = false, precision = 8, scale = 6)
    var interestRate: BigDecimal? = null

    @Column(name = "effective_rate", precision = 8, scale = 6)
    var effectiveRate: BigDecimal? = null

    @Column(name = "disbursement_date", nullable = false)
    var disbursementDate: LocalDate? = null

    @Column(name = "maturity_date", nullable = false)
    var maturityDate: LocalDate? = null

    @Column(name = "repayment_periods", nullable = false)
    var repaymentPeriods: Int? = null

    @Column(name = "tenor_months", precision = 6, scale = 2)
    var tenorMonths: BigDecimal? = null

    @Column(name = "tenor_days")
    var tenorDays: Int? = null

    @Column(name = "total_interest", precision = 18, scale = 2)
    var totalInterest: BigDecimal? = null

    @Column(name = "maturity_amount", precision = 18, scale = 2)
    var maturityAmount: BigDecimal? = null

    @Column(name = "monthly_repayment", precision = 18, scale = 2)
    var monthlyRepayment: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: LoanStatus = LoanStatus.DRAFT

    @Column(name = "document_state", length = 30)
    var documentState: String = "NOT_REQUIRED"

    @Column(name = "asset_class", length = 50)
    var assetClass: String? = null

    @Column(name = "exchange_rate_at_disburse", precision = 12, scale = 6)
    var exchangeRateAtDisburse: BigDecimal? = null

    @Column(name = "notes", columnDefinition = "TEXT")
    var notes: String? = null

    @Column(name = "assigned_officer_id")
    var assignedOfficerId: UUID? = null

    @Column(name = "assigned_group_id")
    var assignedGroupId: UUID? = null

    @Column(name = "created_by")
    var createdBy: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id")
    var portfolio: Portfolio? = null

    @Column(name = "is_sample", nullable = false)
    var isSample: Boolean = false

    @OneToMany(mappedBy = "loan", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val repaymentSchedules: MutableList<RepaymentSchedule> = mutableListOf()

    @OneToMany(mappedBy = "loan", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val loanDocuments: MutableList<LoanDocument> = mutableListOf()
}
