package com.credilink.entity

import com.credilink.enums.PaymentMethod
import com.credilink.enums.PaymentStatus
import jakarta.persistence.*
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "payments")
class Payment : TenantAwareBaseEntity() {

    @Column(name = "repayment_schedule_id", nullable = false)
    var repaymentScheduleId: UUID? = null

    @Column(name = "loan_id", nullable = false)
    var loanId: UUID? = null

    @Column(name = "amount", nullable = false, precision = 18, scale = 2)
    var amount: BigDecimal? = null

    @Column(name = "currency", nullable = false, length = 3)
    var currency: String? = null

    @Column(name = "exchange_rate", precision = 12, scale = 6)
    var exchangeRate: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method")
    var paymentMethod: PaymentMethod? = null

    @Column(name = "payment_reference", length = 100)
    var paymentReference: String? = null

    @Column(name = "payment_date", nullable = false)
    var paymentDate: LocalDate? = null

    @Column(name = "proof_of_payment_path", length = 500)
    var proofOfPaymentPath: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: PaymentStatus = PaymentStatus.PENDING_VERIFICATION

    @Column(name = "approved_by")
    var approvedBy: UUID? = null

    @Column(name = "approved_at")
    var approvedAt: Instant? = null

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    var rejectionReason: String? = null

    @Column(name = "recorded_by", nullable = false)
    var recordedBy: UUID? = null

    @Column(name = "portfolio_id")
    var portfolioId: UUID? = null
}
