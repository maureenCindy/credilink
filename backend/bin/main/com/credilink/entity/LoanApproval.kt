package com.credilink.entity

import com.credilink.enums.ApprovalDecision
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "loan_approvals")
class LoanApproval : TenantAwareBaseEntity() {

    @Column(name = "loan_id", nullable = false)
    var loanId: UUID? = null

    @Column(name = "portfolio_id", nullable = false)
    var portfolioId: UUID? = null

    @Column(name = "approver_id", nullable = false)
    var approverId: UUID? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "decision", nullable = false, length = 10)
    var decision: ApprovalDecision = ApprovalDecision.APPROVED

    @Column(name = "comment", columnDefinition = "TEXT")
    var comment: String? = null

    @Column(name = "decided_at", nullable = false)
    var decidedAt: Instant = Instant.now()
}
