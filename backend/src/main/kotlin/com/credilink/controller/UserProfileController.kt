package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.mapper.toResponse
import com.credilink.repository.UserRepository
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

/**
 * User profile + legacy permission stubs.
 * Replaces deleted UserController and PermissionController.
 */
@RestController
@RequestMapping("/api/v1")
class UserProfileController(
    private val userRepository: UserRepository,
    private val tenantRepository: com.credilink.repository.TenantRepository,
    private val loanRepository: com.credilink.repository.LoanRepository,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val exchangeRateService: com.credilink.service.ExchangeRateService,
) {
    @GetMapping("/users/me")
    fun getMe(): ResponseEntity<ApiResponse<Any>> {
        val auth = AuthContext.current()
        val user = userRepository.findById(auth.userId).orElseThrow()
        val tenant = tenantRepository.findById(auth.tenantId).orElseThrow()
        val role = if (tenant.ownerUserId == user.id) "OWNER" else "STAFF"
        return ResponseEntity.ok(ApiResponse(data = user.toResponse(role), message = "Success", status = 200))
    }

    @PatchMapping("/users/me")
    fun updateMe(@RequestBody body: Map<String, String?>): ResponseEntity<ApiResponse<Any>> {
        val auth = AuthContext.current()
        val user = userRepository.findById(auth.userId).orElseThrow()
        val tenant = tenantRepository.findById(auth.tenantId).orElseThrow()
        val role = if (tenant.ownerUserId == user.id) "OWNER" else "STAFF"

        body["firstName"]?.let { user.firstName = it }
        body["lastName"]?.let { user.lastName = it }
        body["phone"]?.let { user.phone = it }
        body["incomeCurrency"]?.let { user.incomeCurrency = it }
        body["monthlyIncome"]?.let { user.monthlyIncome = java.math.BigDecimal(it) }
        body["monthlyExpenses"]?.let { user.monthlyExpenses = java.math.BigDecimal(it) }
        body["safeInstallmentRatio"]?.let { user.safeInstallmentRatio = java.math.BigDecimal(it) }

        val saved = userRepository.save(user)
        return ResponseEntity.ok(ApiResponse(data = saved.toResponse(role), message = "Profile updated", status = 200))
    }

    /**
     * Portfolio-scoped affordability calculation.
     * Converts user's income (in incomeCurrency) to the portfolio's currency,
     * applies the portfolio's allocation ratios, then calculates capacity.
     */
    @GetMapping("/portfolios/{portfolioId}/affordability")
    fun getAffordability(@PathVariable portfolioId: java.util.UUID): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val auth = AuthContext.current()
        val user = userRepository.findById(auth.userId).orElseThrow()
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, auth.tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Portfolio not found")

        val isConfigured = user.monthlyIncome != null
        if (!isConfigured) {
            return ResponseEntity.ok(ApiResponse(data = mapOf(
                "isProfileConfigured" to false,
                "portfolioCurrency" to portfolio.defaultCurrency,
                "incomeCurrency" to user.incomeCurrency,
            ), message = "Financial profile not configured", status = 200))
        }

        val incomeCurrency = user.incomeCurrency
        val portfolioCurrency = portfolio.defaultCurrency
        val incomeRaw = user.monthlyIncome ?: java.math.BigDecimal.ZERO
        val expensesRaw = user.monthlyExpenses ?: java.math.BigDecimal.ZERO
        val ratio = user.safeInstallmentRatio ?: java.math.BigDecimal("0.25")
        val incomeAlloc = portfolio.incomeAllocationRatio
        val expenseAlloc = portfolio.expenseAllocationRatio

        // Convert income/expenses to portfolio currency
        val conversionNeeded = incomeCurrency != portfolioCurrency
        var conversionRate: String? = null
        var conversionWarning: String? = null

        var income = incomeRaw
        var expenses = expensesRaw

        if (conversionNeeded) {
            try {
                income = exchangeRateService.convert(auth.tenantId, incomeCurrency, portfolioCurrency, incomeRaw)
                expenses = exchangeRateService.convert(auth.tenantId, incomeCurrency, portfolioCurrency, expensesRaw)
                val rateObj = exchangeRateService.getLatestRate(auth.tenantId, incomeCurrency, portfolioCurrency)
                conversionRate = rateObj.rate
            } catch (_: Exception) {
                conversionWarning = "Exchange rate for $incomeCurrency to $portfolioCurrency not configured. Set it in Exchange Rates settings."
            }
        }

        // Apply portfolio allocation ratios
        val allocatedIncome = income.multiply(incomeAlloc).setScale(2, java.math.RoundingMode.HALF_UP)
        val allocatedExpenses = expenses.multiply(expenseAlloc).setScale(2, java.math.RoundingMode.HALF_UP)
        val disposableIncome = allocatedIncome.subtract(allocatedExpenses)
        val maxSafeInstalment = disposableIncome.multiply(ratio).setScale(2, java.math.RoundingMode.HALF_UP)

        // Sum active loan repayments for this portfolio
        val existingMonthly = try {
            loanRepository.findByTenantIdAndStatusNotWithLender(auth.tenantId, com.credilink.enums.LoanStatus.CLOSED)
                .filter { it.status == com.credilink.enums.LoanStatus.ACTIVE && it.portfolio?.id == portfolioId }
                .mapNotNull { it.monthlyRepayment }
                .fold(java.math.BigDecimal.ZERO) { acc, v -> acc.add(v) }
        } catch (_: Exception) { java.math.BigDecimal.ZERO }

        val remainingCapacity = maxSafeInstalment.subtract(existingMonthly)

        return ResponseEntity.ok(ApiResponse(data = mapOf(
            "isProfileConfigured" to true,
            "incomeCurrency" to incomeCurrency,
            "portfolioCurrency" to portfolioCurrency,
            "conversionRate" to conversionRate,
            "conversionWarning" to conversionWarning,
            "monthlyIncome" to income.toPlainString(),
            "monthlyExpenses" to expenses.toPlainString(),
            "incomeAllocationRatio" to incomeAlloc.toPlainString(),
            "expenseAllocationRatio" to expenseAlloc.toPlainString(),
            "allocatedIncome" to allocatedIncome.toPlainString(),
            "allocatedExpenses" to allocatedExpenses.toPlainString(),
            "disposableIncome" to disposableIncome.toPlainString(),
            "safeInstallmentRatio" to ratio.toPlainString(),
            "maxSafeInstalment" to maxSafeInstalment.toPlainString(),
            "existingMonthlyRepayments" to existingMonthly.toPlainString(),
            "remainingCapacity" to remainingCapacity.toPlainString(),
        ), message = "Success", status = 200))
    }

    /**
     * Stub — returns full access permissions.
     * Legacy endpoint used by PermissionProvider. Will be replaced
     * by portfolio-scoped permissions from IAM.
     */
    @GetMapping("/users/me/permissions")
    fun getMyPermissions(): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val auth = AuthContext.current()
        val permissions = mapOf(
            "role" to auth.role,
            "isFullAccess" to true,
            "staffGroupId" to null,
            "staffGroupName" to null,
            "featureAccess" to mapOf(
                "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile", "Create", "Edit", "Export", "View Documents", "Upload Documents")),
                "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "Create", "Edit", "Change Status", "Export", "View Documents", "Upload Documents", "Delete Documents")),
                "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "Record Payment", "Upload Proof", "View Documents", "Export")),
                "payments" to mapOf("enabled" to true, "actions" to listOf("View", "Approve", "Reject", "Export")),
                "tasks" to mapOf("enabled" to true, "actions" to listOf("View Own", "View All", "Create", "Mark Complete")),
                "reports" to mapOf("enabled" to true, "actions" to listOf("View", "Export CSV", "Export PDF")),
                "analytics" to mapOf("enabled" to true, "actions" to listOf("View")),
                "auditlogs" to mapOf("enabled" to true, "actions" to listOf("View"))
            ),
            "fieldVisibility" to mapOf(
                "lenders" to "full",
                "loans" to "full",
                "repayments" to "full",
                "payments" to "full",
                "tasks" to "full"
            )
        )
        return ResponseEntity.ok(ApiResponse(data = permissions, message = "Success", status = 200))
    }

    /**
     * Stub — returns permission metadata.
     * Legacy endpoint used by PermissionProvider.
     */
    @GetMapping("/permissions/metadata")
    fun getPermissionMetadata(): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val metadata = mapOf(
            "version" to "1.0",
            "tiers" to listOf("none", "reference", "basic", "standard", "full"),
            "entities" to emptyMap<String, Any?>()
        )
        return ResponseEntity.ok(ApiResponse(data = metadata, message = "Success", status = 200))
    }
}
