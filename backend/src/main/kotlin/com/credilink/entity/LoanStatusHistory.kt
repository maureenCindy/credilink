package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "loan_status_history")
class LoanStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "loan_id", nullable = false)
    var loanId: UUID? = null

    @Column(name = "from_status", length = 20)
    var fromStatus: String? = null

    @Column(name = "to_status", nullable = false, length = 20)
    var toStatus: String = ""

    @Column(name = "changed_by")
    var changedBy: UUID? = null

    @Column(name = "reason", columnDefinition = "TEXT")
    var reason: String? = null

    @Column(name = "changed_at", nullable = false)
    var changedAt: Instant = Instant.now()
}
