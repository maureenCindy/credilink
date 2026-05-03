package com.credilink.entity

import jakarta.persistence.*
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "financial_profile_history")
class FinancialProfileHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "user_id", nullable = false)
    var userId: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "income_currency", length = 3)
    var incomeCurrency: String? = null

    @Column(name = "monthly_income", precision = 18, scale = 2)
    var monthlyIncome: BigDecimal? = null

    @Column(name = "monthly_expenses", precision = 18, scale = 2)
    var monthlyExpenses: BigDecimal? = null

    @Column(name = "safe_installment_ratio", precision = 5, scale = 4)
    var safeInstallmentRatio: BigDecimal? = null

    @Column(name = "effective_from", nullable = false)
    var effectiveFrom: Instant = Instant.now()

    @Column(name = "created_at", nullable = false)
    var createdAt: Instant = Instant.now()
}
