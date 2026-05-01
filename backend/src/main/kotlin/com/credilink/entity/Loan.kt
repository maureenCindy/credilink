package com.credilink.entity

import com.credilink.enums.ClosureReason
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.enums.RiskState
import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "loans")
class Loan : TenantAwareBaseEntity() {

    @Column(name = "loan_code", nullable = false, length = 20)
    var loanCode: String? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lender_id", nullable = false)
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

    @Column(name = "interest_rate", nullable = false, precision = 12, scale = 6)
    var interestRate: BigDecimal? = null

    @Column(name = "effective_rate", precision = 12, scale = 6)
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

    @Enumerated(EnumType.STRING)
    @Column(name = "risk_state", length = 20)
    var riskState: RiskState = RiskState.HEALTHY

    @Enumerated(EnumType.STRING)
    @Column(name = "closure_reason", length = 20)
    var closureReason: ClosureReason? = null

    /**
     * When this loan was closed with reason=REFINANCED, points to the replacement loan.
     * Set on closeLoan; lets analytics trace refinance chains and prevents the Refinance
     * Candidates panel from re-suggesting a loan that was already acted on.
     */
    @Column(name = "refinanced_by_loan_id")
    var refinancedByLoanId: UUID? = null

    @Column(name = "document_state", length = 30)
    var documentState: String = "NOT_REQUIRED"

    @Column(name = "notes", columnDefinition = "TEXT")
    var notes: String? = null

    @Column(name = "assigned_to")
    var assignedTo: UUID? = null

    @Column(name = "created_by")
    var createdBy: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id")
    var portfolio: Portfolio? = null

    @Column(name = "is_sample", nullable = false)
    var isSample: Boolean = false

    // ── Loan Product Engine fields ──

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "loan_product_id")
    var loanProduct: LoanProduct? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "interest_model_snapshot", columnDefinition = "jsonb")
    var interestModelSnapshot: Map<String, Any>? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "repayment_model_snapshot", columnDefinition = "jsonb")
    var repaymentModelSnapshot: Map<String, Any>? = null

    @Column(name = "payment_frequency", length = 20)
    var paymentFrequency: String? = null

    @Column(name = "rate_frequency", length = 5)
    var rateFrequency: String? = "PA"

    @Column(name = "submitted_for_approval_at")
    var submittedForApprovalAt: Instant? = null

    @OneToMany(mappedBy = "loan", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val repaymentSchedules: MutableList<RepaymentSchedule> = mutableListOf()

    @OneToMany(mappedBy = "loan", cascade = [CascadeType.PERSIST, CascadeType.MERGE], fetch = FetchType.LAZY)
    val loanDocuments: MutableList<LoanDocument> = mutableListOf()
}
