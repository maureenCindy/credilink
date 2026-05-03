package com.credilink.entity

import jakarta.persistence.*
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "portfolio_budget_history")
class PortfolioBudgetHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "portfolio_id", nullable = false)
    var portfolioId: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "income_allocation_ratio", precision = 5, scale = 4)
    var incomeAllocationRatio: BigDecimal? = null

    @Column(name = "expense_allocation_ratio", precision = 5, scale = 4)
    var expenseAllocationRatio: BigDecimal? = null

    @Column(name = "benchmark_rate", precision = 12, scale = 6)
    var benchmarkRate: BigDecimal? = null

    @Column(name = "effective_from", nullable = false)
    var effectiveFrom: Instant = Instant.now()

    @Column(name = "created_at", nullable = false)
    var createdAt: Instant = Instant.now()
}
