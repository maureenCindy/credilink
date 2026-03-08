package com.credilink.entity

import com.credilink.enums.RepaymentStatus
import jakarta.persistence.*
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "repayment_schedules")
class RepaymentSchedule : TenantAwareBaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "loan_id", nullable = false)
    var loan: Loan? = null

    @Column(name = "period_number", nullable = false)
    var periodNumber: Int? = null

    @Column(name = "due_date", nullable = false)
    var dueDate: LocalDate? = null

    @Column(name = "expected_amount", nullable = false, precision = 18, scale = 2)
    var expectedAmount: BigDecimal? = null

    @Column(name = "actual_amount_paid", precision = 18, scale = 2)
    var actualAmountPaid: BigDecimal? = null

    @Column(name = "payment_date")
    var paymentDate: LocalDate? = null

    @Column(name = "variance", precision = 18, scale = 2)
    var variance: BigDecimal? = null

    @Column(name = "outstanding_balance", nullable = false, precision = 18, scale = 2)
    var outstandingBalance: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: RepaymentStatus = RepaymentStatus.PENDING

    @Column(name = "proof_of_payment_path", length = 500)
    var proofOfPaymentPath: String? = null

    @Column(name = "notes", columnDefinition = "TEXT")
    var notes: String? = null

    @Column(name = "approved_by")
    var approvedBy: UUID? = null

    @Column(name = "approved_at")
    var approvedAt: Instant? = null
}
