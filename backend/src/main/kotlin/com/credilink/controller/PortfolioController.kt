package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.entity.Portfolio
import com.credilink.enums.PortfolioType
import com.credilink.iam.AuthContext
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.iam.PortfolioScopeManager
import com.credilink.service.PortfolioService
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.math.BigDecimal
import java.util.UUID

data class CreatePortfolioRequest(
    @field:NotBlank @field:Size(max = 100) val name: String,
    val description: String? = null,
    @field:NotBlank @field:Size(max = 3) val defaultCurrency: String = "USD",
    @field:NotBlank @field:Size(max = 50) val timezone: String = "UTC",
    val fiscalYearStartMonth: Int = 1,
    @field:Size(max = 20) val dateFormat: String = "DD/MM/YYYY",
    val incomeAllocationRatio: BigDecimal = BigDecimal("1.0"),
    val expenseAllocationRatio: BigDecimal = BigDecimal("0.0"),
    val portfolioType: PortfolioType? = null,
    /** Optional. Annual rate (%) above which the loan calculator flags loans as "high cost". */
    val benchmarkRate: BigDecimal? = null,
)

data class UpdatePortfolioRequest(
    @field:Size(max = 100) val name: String? = null,
    val description: String? = null,
    @field:Size(max = 20) val brandColor: String? = null,
    @field:Size(max = 500) val logoUrl: String? = null,
    val portfolioType: String? = null,
    val benchmarkRate: BigDecimal? = null,
    val incomeAllocationRatio: BigDecimal? = null,
    val expenseAllocationRatio: BigDecimal? = null,
    val requiredApprovers: Int? = null,
    val enforceMakerChecker: Boolean? = null,
    val eligibleApproverRoles: List<String>? = null,
    @field:Size(max = 3) val defaultCurrency: String? = null,
    @field:Size(max = 50) val timezone: String? = null,
    val fiscalYearStartMonth: Int? = null,
    @field:Size(max = 20) val dateFormat: String? = null,
)

data class PortfolioResponse(
    val id: UUID,
    val name: String,
    val description: String?,
    val defaultCurrency: String,
    val timezone: String,
    val fiscalYearStartMonth: Int,
    val dateFormat: String,
    val benchmarkRate: String?,
    val incomeAllocationRatio: String,
    val expenseAllocationRatio: String,
    val portfolioType: PortfolioType?,
    val status: String,
    val isSample: Boolean,
    val memberCount: Long,
    val brandColor: String?,
    val logoUrl: String?,
    val requiredApprovers: Int,
    val enforceMakerChecker: Boolean,
    val eligibleApproverRoles: List<String>,
)

data class LoginDestination(val path: String)

@RestController
@RequestMapping("/api/v1/portfolios")
class PortfolioController(
    private val portfolioService: PortfolioService,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val portfolioScopeManager: PortfolioScopeManager
) {

    @GetMapping
    fun listPortfolios(): ResponseEntity<ApiResponse<List<PortfolioResponse>>> {
        val auth = AuthContext.current()
        val portfolios = portfolioService.getUserPortfolios(auth.userId)
        val responses = portfolios.map { it.toResponse() }
        return ResponseEntity.ok(ApiResponse(data = responses, message = "Success", status = 200))
    }

    @PostMapping
    fun createPortfolio(@Valid @RequestBody request: CreatePortfolioRequest): ResponseEntity<ApiResponse<PortfolioResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioService.createPortfolio(
            tenantId = auth.tenantId,
            ownerId = auth.userId,
            name = request.name,
            description = request.description,
            defaultCurrency = request.defaultCurrency,
            timezone = request.timezone,
            fiscalYearStartMonth = request.fiscalYearStartMonth,
            dateFormat = request.dateFormat,
            incomeAllocationRatio = request.incomeAllocationRatio,
            expenseAllocationRatio = request.expenseAllocationRatio,
            portfolioType = request.portfolioType,
            benchmarkRate = request.benchmarkRate,
        )

        // Sync IAM after transaction commits — outside @Transactional boundary.
        // No scoped-role assignment for the creator: they're the tenant Owner with god-mode via
        // StaffPermissionService.hasAccess bypass. Inviting other members will create portfolio
        // role grants the normal way (PortfolioMemberController).
        try {
            portfolioScopeManager.ensureRoles(auth.tenantId)
            portfolioScopeManager.ensureScope(auth.tenantId, portfolio.id!!, request.name)
        } catch (e: Exception) {
            // Non-fatal — backfill on next restart will fix it
            org.slf4j.LoggerFactory.getLogger(javaClass).warn("IAM sync after portfolio creation: {}", e.message)
        }

        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = portfolio.toResponse(), message = "Portfolio created", status = 201))
    }

    @GetMapping("/{id}")
    fun getPortfolio(@PathVariable id: UUID): ResponseEntity<ApiResponse<PortfolioResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioService.getPortfolio(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = portfolio.toResponse(), message = "Success", status = 200))
    }

    @GetMapping("/{id}/approver-pool")
    fun getApproverPool(@PathVariable id: UUID): ResponseEntity<ApiResponse<com.credilink.service.ApproverPool>> {
        val auth = AuthContext.current()
        val pool = portfolioService.getApproverPool(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = pool, message = "Success", status = 200))
    }

    @PutMapping("/{id}")
    fun updatePortfolio(@PathVariable id: UUID, @Valid @RequestBody request: UpdatePortfolioRequest): ResponseEntity<ApiResponse<PortfolioResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioService.updatePortfolio(
            id, auth.tenantId, request.name, request.description, request.brandColor, request.logoUrl,
            request.benchmarkRate, request.incomeAllocationRatio, request.expenseAllocationRatio,
            request.requiredApprovers, request.enforceMakerChecker, request.eligibleApproverRoles,
            request.defaultCurrency, request.timezone, request.fiscalYearStartMonth, request.dateFormat,
        )
        return ResponseEntity.ok(ApiResponse(data = portfolio.toResponse(), message = "Portfolio updated", status = 200))
    }

    @PostMapping("/{id}/archive")
    fun archivePortfolio(@PathVariable id: UUID): ResponseEntity<ApiResponse<PortfolioResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioService.archivePortfolio(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = portfolio.toResponse(), message = "Portfolio archived", status = 200))
    }

    @DeleteMapping("/{id}")
    fun deletePortfolio(@PathVariable id: UUID): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        portfolioService.deletePortfolio(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Portfolio deleted", status = 200))
    }

    /**
     * Returns where the frontend should redirect after login.
     * Called after OTP verification to determine the landing page.
     *
     * Tenant Owners reach the dashboard regardless of portfolio_member membership — they have
     * god-mode via the StaffPermissionService bypass and access portfolios they own without
     * needing a row in portfolio_members. Non-owners route based on membership.
     */
    @GetMapping("/login-destination")
    fun getLoginDestination(): ResponseEntity<ApiResponse<LoginDestination>> {
        val auth = AuthContext.current()
        val isOwner = portfolioService.userOwnsAnyPortfolio(auth.userId)
        val hasMembership = portfolioMemberRepository.findByUserId(auth.userId).isNotEmpty()
        val destination = if (isOwner || hasMembership) LoginDestination("/dashboard")
                          else LoginDestination("/portfolios/create")
        return ResponseEntity.ok(ApiResponse(data = destination, message = "Success", status = 200))
    }

    private fun Portfolio.toResponse() = PortfolioResponse(
        id = id!!,
        name = name ?: "",
        description = description,
        defaultCurrency = defaultCurrency,
        timezone = timezone,
        fiscalYearStartMonth = fiscalYearStartMonth,
        dateFormat = dateFormat,
        benchmarkRate = benchmarkRate?.toPlainString(),
        incomeAllocationRatio = incomeAllocationRatio.toPlainString(),
        expenseAllocationRatio = expenseAllocationRatio.toPlainString(),
        portfolioType = portfolioType,
        status = status.name,
        isSample = isSample,
        memberCount = portfolioMemberRepository.countByPortfolioId(id!!),
        brandColor = brandColor,
        logoUrl = logoUrl,
        requiredApprovers = requiredApprovers,
        enforceMakerChecker = enforceMakerChecker,
        eligibleApproverRoles = eligibleApproverRoles,
    )
}
