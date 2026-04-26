package com.credilink.entity

import com.credilink.enums.PortfolioStatus
import com.credilink.enums.PortfolioType
import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.util.UUID

@Entity
@Table(
    name = "portfolios",
    uniqueConstraints = [UniqueConstraint(columnNames = ["tenant_id", "name"])]
)
class Portfolio : TenantAwareBaseEntity() {

    @Column(name = "owner_id", nullable = false)
    var ownerId: UUID? = null

    @Column(name = "name", nullable = false, length = 100)
    var name: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    @Column(name = "default_currency", nullable = false, length = 3)
    var defaultCurrency: String = "USD"

    @Column(name = "timezone", nullable = false, length = 50)
    var timezone: String = "UTC"

    @Column(name = "fiscal_year_start_month", nullable = false)
    var fiscalYearStartMonth: Int = 1

    @Column(name = "date_format", nullable = false, length = 20)
    var dateFormat: String = "DD/MM/YYYY"

    @Column(name = "benchmark_rate", precision = 12, scale = 6)
    var benchmarkRate: java.math.BigDecimal? = null

    @Column(name = "income_allocation_ratio", precision = 5, scale = 4)
    var incomeAllocationRatio: java.math.BigDecimal = java.math.BigDecimal("1.0")

    @Column(name = "expense_allocation_ratio", precision = 5, scale = 4)
    var expenseAllocationRatio: java.math.BigDecimal = java.math.BigDecimal("0.0")

    @Enumerated(EnumType.STRING)
    @Column(name = "portfolio_type", length = 50)
    var portfolioType: PortfolioType? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    var status: PortfolioStatus = PortfolioStatus.ACTIVE

    @Column(name = "is_sample", nullable = false)
    var isSample: Boolean = false

    @Column(name = "brand_color", length = 20)
    var brandColor: String? = null

    @Column(name = "logo_url", length = 500)
    var logoUrl: String? = null

    @Column(name = "agreement_mode", length = 20)
    var agreementMode: String = "NONE"

    @Column(name = "agreement_template_path", length = 500)
    var agreementTemplatePath: String? = null

    @Column(name = "quiet_hours_start", length = 5)
    var quietHoursStart: String = "22:00"

    @Column(name = "quiet_hours_end", length = 5)
    var quietHoursEnd: String = "07:00"

    @Column(name = "max_reminders_per_loan")
    var maxRemindersPerLoan: Int = 5

    @Column(name = "verdict_green_max_rate", precision = 5, scale = 2)
    var verdictGreenMaxRate: java.math.BigDecimal = java.math.BigDecimal("6.00")

    @Column(name = "verdict_green_max_tenor")
    var verdictGreenMaxTenor: Int = 12

    @Column(name = "verdict_amber_max_rate", precision = 5, scale = 2)
    var verdictAmberMaxRate: java.math.BigDecimal = java.math.BigDecimal("10.00")

    @Column(name = "verdict_amber_max_tenor")
    var verdictAmberMaxTenor: Int = 24

    @Column(name = "required_approvers", nullable = false)
    var requiredApprovers: Int = 0

    @Column(name = "enforce_maker_checker", nullable = false)
    var enforceMakerChecker: Boolean = true

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "eligible_approver_roles", nullable = false, columnDefinition = "jsonb")
    var eligibleApproverRoles: List<String> = listOf("Admin")

    @OneToMany(mappedBy = "portfolio", fetch = FetchType.LAZY)
    val members: MutableList<PortfolioMember> = mutableListOf()

    @OneToMany(mappedBy = "portfolio", fetch = FetchType.LAZY)
    val roles: MutableList<PortfolioRole> = mutableListOf()
}
