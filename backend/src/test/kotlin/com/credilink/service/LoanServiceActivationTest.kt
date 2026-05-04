package com.credilink.service

import com.credilink.entity.Lender
import com.credilink.entity.Loan
import com.credilink.entity.Portfolio
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.tenant.PlanEnforcementService
import com.credilink.repository.AuditLogRepository
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanApprovalRepository
import com.credilink.repository.LoanCommentRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanProductRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.LoanStatusHistoryRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.PortfolioDocumentTemplateRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatCode
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import dev.mpofusindie.iam.security.IamUserDetails
import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

/**
 * Pins the dual-path activation contract on `LoanService.activateLoan`.
 *
 * Three creation paths produce two activation paths:
 *   • Legacy (`interestModel` set) → InterestCalculator on the controller side, legacy schedule generator
 *   • Product-template (`loanProduct` set, snapshots populated) → LoanCalculationEngine + new generator
 *   • Manual product-engine (snapshots populated, no product FK) → same as product-template
 *
 * The bug we're guarding against: a previous condition gated the legacy path on
 * `loan.loanProduct == null`. That funnelled manual product-engine loans (no product FK but
 * snapshots present) into the legacy path, where they NPE'd on the null `interestModel`
 * field. This test pins the corrected gating: legacy path only fires when
 * `interestModel != null`, snapshot path covers the rest.
 */
class LoanServiceActivationTest {

    private val loanRepository = mockk<LoanRepository>(relaxed = true)
    private val lenderRepository = mockk<LenderRepository>()
    private val repaymentService = mockk<RepaymentService>(relaxed = true)
    private val repaymentScheduleRepository = mockk<RepaymentScheduleRepository>(relaxed = true)
    private val planEnforcementService = mockk<PlanEnforcementService>(relaxed = true)
    private val auditService = mockk<AuditService>(relaxed = true)
    private val taskRepository = mockk<TaskRepository>(relaxed = true)
    private val userRepository = mockk<UserRepository>()
    private val tenantRepository = mockk<TenantRepository>()
    private val loanDocumentRepository = mockk<LoanDocumentRepository>(relaxed = true)
    private val agreementGenerationService = mockk<AgreementGenerationService>(relaxed = true)
    private val taskService = mockk<TaskService>(relaxed = true)
    private val taskStatusHistoryService = mockk<TaskStatusHistoryService>(relaxed = true)
    private val portfolioRepository = mockk<PortfolioRepository>()
    private val loanStatusHistoryRepository = mockk<LoanStatusHistoryRepository>(relaxed = true)
    private val lifecycleStageService = mockk<LifecycleStageService>(relaxed = true)
    private val loanProductRepository = mockk<LoanProductRepository>()
    private val loanApprovalService = mockk<LoanApprovalService>(relaxed = true)
    private val auditLogRepository = mockk<AuditLogRepository>(relaxed = true)
    private val loanApprovalRepository = mockk<LoanApprovalRepository>(relaxed = true)
    private val paymentRepository = mockk<PaymentRepository>(relaxed = true)
    private val notificationEventPublisher = mockk<NotificationEventPublisher>(relaxed = true)
    private val portfolioDocumentTemplateRepository = mockk<PortfolioDocumentTemplateRepository>()
    private val loanCommentRepository = mockk<LoanCommentRepository>(relaxed = true)
    private val loanStatementPdfService = mockk<LoanStatementPdfService>(relaxed = true)

    private val service = LoanService(
        loanRepository,
        lenderRepository,
        repaymentService,
        repaymentScheduleRepository,
        planEnforcementService,
        auditService,
        taskRepository,
        userRepository,
        tenantRepository,
        loanDocumentRepository,
        agreementGenerationService,
        taskService,
        taskStatusHistoryService,
        portfolioRepository,
        loanStatusHistoryRepository,
        lifecycleStageService,
        loanProductRepository,
        loanApprovalService,
        auditLogRepository,
        loanApprovalRepository,
        paymentRepository,
        notificationEventPublisher,
        portfolioDocumentTemplateRepository,
        loanCommentRepository,
        loanStatementPdfService,
    )

    private val tenantId = UUID.randomUUID()
    private val userId = UUID.randomUUID()
    private val portfolioId = UUID.randomUUID()
    private val loanId = UUID.randomUUID()

    @BeforeEach
    fun authenticate() {
        val details = mockk<IamUserDetails>()
        every { details.userId } returns userId
        every { details.tenantId } returns tenantId
        every { details.username } returns "owner@test.com"
        every { details.authorities } returns listOf(SimpleGrantedAuthority("ROLE_OWNER"))
        SecurityContextHolder.getContext().authentication =
            UsernamePasswordAuthenticationToken(details, null, emptyList())

        // No agreement template — keeps the activation path simple and avoids template branching.
        every { portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(any(), any()) } returns null
        every { loanApprovalService.assertActivatable(any(), any()) } returns Unit
        every { loanRepository.save(any()) } answers { firstArg() }
        // Relaxed mocks generate Object() as defaults, which the JpaRepository return-type
        // checker rejects on `save`. Stub the typed save explicitly so it round-trips.
        every { loanStatusHistoryRepository.save(any<com.credilink.entity.LoanStatusHistory>()) } answers { firstArg() }
    }

    @AfterEach
    fun cleanup() {
        SecurityContextHolder.clearContext()
    }

    @Test
    fun `manual product-engine loan activates without NPE — the regression guard`() {
        // The bug: a draft created via "Manual configuration" (snapshot populated, no
        // loanProduct FK) used to crash on `loan.interestModel!!` because the legacy branch
        // assumed every product-FK-less loan was legacy. Now the legacy branch only fires
        // when `interestModel` itself is set.
        val loan = manualProductEngineDraft()
        every { loanRepository.findByIdAndTenantId(loanId, tenantId) } returns loan

        assertThatCode { service.activateLoan(loanId, tenantId) }.doesNotThrowAnyException()

        // Snapshot path also drives the schedule generator — verify the new engine fired.
        verify { repaymentService.generateScheduleFromEngine(any(), any()) }
        verify(exactly = 0) { repaymentService.generateSchedule(any()) }
    }

    @Test
    fun `legacy loan activates via the legacy calculator`() {
        // Counterpart contract: a draft that was created with the legacy `interestModel`
        // field still uses the legacy InterestCalculator + legacy schedule generator. If
        // we ever route a legacy loan through the new engine accidentally, the resulting
        // amortization will silently differ.
        val loan = legacyDraft()
        every { loanRepository.findByIdAndTenantId(loanId, tenantId) } returns loan

        val captured = slot<Loan>()
        every { loanRepository.save(capture(captured)) } answers { firstArg() }

        service.activateLoan(loanId, tenantId)

        // Legacy calc populates these fields server-side.
        assertThat(captured.captured.totalInterest).isNotNull()
        assertThat(captured.captured.maturityAmount).isNotNull()
        // Snapshot path was not taken.
        verify(exactly = 0) { repaymentService.generateScheduleFromEngine(any(), any()) }
        verify { repaymentService.generateSchedule(any()) }
    }

    // ── Fixtures ──────────────────────────────────────────────────────────────────────

    private fun portfolio(): Portfolio = Portfolio().apply {
        this.id = portfolioId
        this.tenantId = this@LoanServiceActivationTest.tenantId
        this.name = "Test Portfolio"
        this.timezone = "UTC"
        this.defaultCurrency = "USD"
    }

    private fun lender(): Lender = Lender().apply {
        this.id = UUID.randomUUID()
        this.tenantId = this@LoanServiceActivationTest.tenantId
        this.firstName = "Test"
        this.surname = "Lender"
    }

    /**
     * A draft created via the "Manual configuration" flow on the new wizard:
     *   • no `loanProduct` FK
     *   • no legacy `interestModel`
     *   • snapshots populated with the chosen interest method + repayment shape
     */
    private fun manualProductEngineDraft(): Loan = Loan().apply {
        this.id = loanId
        this.tenantId = this@LoanServiceActivationTest.tenantId
        this.loanCode = "MAN-001"
        this.lender = lender()
        this.portfolio = portfolio()
        this.currency = "USD"
        this.principalAmount = BigDecimal("10000")
        this.proceeds = BigDecimal("10000")
        this.interestRate = BigDecimal("12")
        this.rateFrequency = "PA"
        this.repaymentPeriods = 12
        this.tenorMonths = BigDecimal("12")
        this.disbursementDate = LocalDate.now()
        this.maturityDate = LocalDate.now().plusMonths(12)
        this.status = LoanStatus.DRAFT
        // Critical for this test: legacy field is null, snapshots populated.
        this.interestModel = null
        this.loanProduct = null
        this.paymentFrequency = "MONTHLY"
        this.interestModelSnapshot = mapOf(
            "interestMethod" to "SIMPLE",
            "compoundingFrequency" to "",
            "rateType" to "FIXED",
        )
        this.repaymentModelSnapshot = mapOf(
            "paymentFrequency" to "MONTHLY",
            "principalPaymentType" to "AMORTIZED",
            "interestPaymentTiming" to "PERIODIC",
            "gracePeriodType" to "NONE",
            "gracePeriodDuration" to 0,
        )
    }

    /**
     * A draft created via the legacy single-model path. `interestModel` populated, snapshots null.
     */
    private fun legacyDraft(): Loan = Loan().apply {
        this.id = loanId
        this.tenantId = this@LoanServiceActivationTest.tenantId
        this.loanCode = "LEG-001"
        this.lender = lender()
        this.portfolio = portfolio()
        this.currency = "USD"
        this.principalAmount = BigDecimal("10000")
        this.proceeds = BigDecimal("10000")
        this.interestRate = BigDecimal("12")
        this.rateFrequency = "PA"
        this.repaymentPeriods = 12
        this.tenorMonths = BigDecimal("12")
        this.disbursementDate = LocalDate.now()
        this.maturityDate = LocalDate.now().plusMonths(12)
        this.status = LoanStatus.DRAFT
        this.interestModel = InterestModel.NON_COMPOUND_MONTHLY
        this.loanProduct = null
        this.interestModelSnapshot = null
        this.repaymentModelSnapshot = null
    }
}
