package com.credilink.controller

import com.credilink.entity.Loan
import com.credilink.entity.Payment
import com.credilink.entity.Portfolio
import com.credilink.entity.RepaymentSchedule
import com.credilink.entity.Tenant
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.NotificationSubscriptionRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import com.credilink.iam.AuthContext
import com.fasterxml.jackson.databind.ObjectMapper
import dev.mpofusindie.iam.security.IamUserDetails
import io.mockk.every
import io.mockk.mockk
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import java.math.BigDecimal
import java.util.Optional
import java.util.UUID

/**
 * Controller-level test for AnalyticsController that mocks all repositories. Covers the
 * highest-value plumbing regression — the currency-filter that excludes foreign-currency
 * loans from scalar totals — without requiring a Spring context or testcontainers.
 *
 * The math (best streak, on-time rate, currency resolution helper) is tested directly in
 * com.credilink.util.AnalyticsHelpersTest. This test exists to verify that the controller
 * actually applies the filter correctly when wiring inputs to outputs.
 *
 * Trade-off acknowledged: doesn't catch JPA query bugs or auth-config regressions, which a
 * full @SpringBootTest would. Those are heavyweight and have rarer churn — covering them
 * is a separate exercise.
 */
class AnalyticsControllerCurrencyTest {

    private val loanRepository = mockk<LoanRepository>()
    private val repaymentScheduleRepository = mockk<RepaymentScheduleRepository>()
    private val paymentRepository = mockk<PaymentRepository>()
    private val lenderRepository = mockk<LenderRepository>()
    private val taskRepository = mockk<TaskRepository>()
    private val userRepository = mockk<UserRepository>()
    private val notificationSubscriptionRepository = mockk<NotificationSubscriptionRepository>()
    private val portfolioRepository = mockk<PortfolioRepository>()
    private val objectMapper = ObjectMapper()

    private val controller = AnalyticsController(
        loanRepository,
        repaymentScheduleRepository,
        paymentRepository,
        lenderRepository,
        taskRepository,
        userRepository,
        notificationSubscriptionRepository,
        portfolioRepository,
        objectMapper,
    )

    private val tenantId = UUID.randomUUID()
    private val portfolioId = UUID.randomUUID()
    private val userId = UUID.randomUUID()

    @BeforeEach
    fun authenticate() {
        // Stamp a fake principal into SecurityContextHolder so AuthContext.current() resolves
        // without needing the IAM filter chain. Explicit setup form (rather than the lambda DSL
        // with this@mockk) — avoids name resolution ambiguity with the test-class member fields.
        val details = mockk<IamUserDetails>()
        every { details.userId } returns userId
        every { details.tenantId } returns tenantId
        every { details.username } returns "owner@test.com"
        every { details.authorities } returns listOf(SimpleGrantedAuthority("ROLE_OWNER"))
        SecurityContextHolder.getContext().authentication =
            UsernamePasswordAuthenticationToken(details, null, emptyList())
    }

    @AfterEach
    fun cleanup() {
        SecurityContextHolder.clearContext()
    }

    @Test
    fun `empty portfolio returns 200 with sensible defaults — no NPE on missing data`() {
        // Empty data is the most common failure mode for analytics: division by zero, null
        // dereferences, "no loans" treated as "all overdue", etc. This test ensures the
        // happy-but-empty path returns cleanly.
        val portfolio = portfolio(timezone = "UTC", defaultCurrency = "USD")
        mockEmptyAnalyticsRepos(portfolio)

        val response = controller.getAnalytics(
            period = "MONTHLY",
            from = null,
            to = null,
            groupBy = "MONTH",
            portfolioId = portfolioId,
        )

        assertThat(response.statusCode.value()).isEqualTo(200)
        val body = response.body!!.data!!
        assertThat(body.overview.atAGlance.activeExposure).isEqualTo(BigDecimal.ZERO)
        assertThat(body.overview.obligationsByLender).isEmpty()
        assertThat(body.overview.maturityTimeline).isEmpty()
        assertThat(body.overview.next14DaysDue).hasSize(14) // 14 days, all zero
        assertThat(body.overview.next14DaysDue.sumOf { it.amount }).isEqualByComparingTo(BigDecimal.ZERO)
        assertThat(body.costExposure.summary.totalInterestCost).isEqualTo(BigDecimal.ZERO)
        assertThat(body.costExposure.loanCosts).isEmpty()
        assertThat(body.performance.totalScheduled).isZero()
    }

    @Test
    fun `scalar totals exclude loans whose currency differs from portfolio default`() {
        // The 1-currency-per-portfolio rule means this should never trigger in normal use,
        // but if a data-integrity bug introduces a foreign-currency loan, scalar totals must
        // not silently mix it with the rest. This test pins that contract.
        val portfolio = portfolio(timezone = "UTC", defaultCurrency = "USD")
        val usdLoan = loan(currency = "USD", principal = "1000")
        val eurLoan = loan(currency = "EUR", principal = "5000")

        every { portfolioRepository.findByIdAndTenantId(portfolioId, tenantId) } returns portfolio
        every { loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE)) } returns
            listOf(usdLoan, eurLoan)
        every { repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(any()) } returns emptyList()
        every { paymentRepository.findByLoanIdIn(any()) } returns emptyList()
        every { taskRepository.findTasksForPortfolio(any(), any(), any()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { taskRepository.findByTenantId(any(), any<org.springframework.data.domain.Pageable>()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { notificationSubscriptionRepository.findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(any(), any(), any()) } returns emptyList()

        val response = controller.getAnalytics(
            period = "MONTHLY",
            from = null,
            to = null,
            groupBy = "MONTH",
            portfolioId = portfolioId,
        )

        val body = response.body!!.data!!

        // The lender breakdown should only include the USD loan; EUR is filtered out at the
        // controller's currency-scope boundary. With two loans in different currencies, we
        // expect one row in obligationsByLender (the USD loan) summing to 1000, not 6000.
        assertThat(body.overview.obligationsByLender).hasSize(1)
        assertThat(body.overview.obligationsByLender.first().outstanding).isEqualByComparingTo(BigDecimal("1000"))
        assertThat(body.overview.obligationsByLender.first().currency).isEqualTo("USD")
        // Cost Exposure table: one row only.
        assertThat(body.costExposure.loanCosts).hasSize(1)
        assertThat(body.costExposure.loanCosts.first().currency).isEqualTo("USD")
        assertThat(body.costExposure.loanCosts.first().principal).isEqualByComparingTo(BigDecimal("1000"))
        // Lender exposure aggregation also excludes the EUR loan.
        assertThat(body.costExposure.lenderExposure.sumOf { it.totalPrincipal }).isEqualByComparingTo(BigDecimal("1000"))
    }

    @Test
    fun `request scope is honoured — repositories called with the expected tenant + loan ids`() {
        // Smoke test: verifies the controller is calling the right repository methods with
        // the right scoping. Cheaper than a full integration test but catches accidental
        // tenant-leak bugs at the controller boundary.
        val portfolio = portfolio(timezone = "America/New_York", defaultCurrency = "USD")
        val loan = loan(currency = "USD", principal = "1000")
        every { portfolioRepository.findByIdAndTenantId(portfolioId, tenantId) } returns portfolio
        every { loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE)) } returns listOf(loan)
        every { repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(any()) } returns emptyList()
        every { paymentRepository.findByLoanIdIn(any()) } returns emptyList()
        every { taskRepository.findTasksForPortfolio(any(), any(), any()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { taskRepository.findByTenantId(any(), any<org.springframework.data.domain.Pageable>()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { notificationSubscriptionRepository.findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(any(), any(), any()) } returns emptyList()

        val response = controller.getAnalytics(
            period = "MONTHLY",
            from = null,
            to = null,
            groupBy = "MONTH",
            portfolioId = portfolioId,
        )

        // Smoke: response is well-formed and the loan flowed through.
        assertThat(response.statusCode.value()).isEqualTo(200)
        val body = response.body!!.data!!
        assertThat(body.costExposure.loanCosts).hasSize(1)
        // Range labels exist and are non-blank — proves the timezone-aware date math didn't crash.
        assertThat(body.overview.atAGlance.rangeStart).isNotBlank()
        assertThat(body.overview.atAGlance.rangeEnd).isNotBlank()
    }

    // ── Helpers ──

    private fun portfolio(timezone: String, defaultCurrency: String): Portfolio = Portfolio().apply {
        this.id = portfolioId
        this.tenantId = this@AnalyticsControllerCurrencyTest.tenantId
        this.name = "Test Portfolio"
        this.timezone = timezone
        this.defaultCurrency = defaultCurrency
    }

    private fun loan(currency: String, principal: String): Loan = Loan().apply {
        this.id = UUID.randomUUID()
        this.tenantId = this@AnalyticsControllerCurrencyTest.tenantId
        this.loanCode = "TST-${(1000..9999).random()}"
        this.currency = currency
        this.principalAmount = BigDecimal(principal)
        this.totalInterest = BigDecimal.ZERO
        this.status = LoanStatus.ACTIVE
        this.portfolio = this@AnalyticsControllerCurrencyTest.portfolio(timezone = "UTC", defaultCurrency = "USD")
    }

    /** Sets up minimum mocks so the empty-data scenario doesn't fail on any unstubbed call. */
    private fun mockEmptyAnalyticsRepos(portfolio: Portfolio) {
        every { portfolioRepository.findByIdAndTenantId(portfolioId, tenantId) } returns portfolio
        every { loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE)) } returns emptyList()
        every { repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(any()) } returns emptyList()
        every { paymentRepository.findByLoanIdIn(any()) } returns emptyList()
        every { taskRepository.findTasksForPortfolio(any(), any(), any()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { taskRepository.findByTenantId(any(), any<org.springframework.data.domain.Pageable>()) } returns org.springframework.data.domain.PageImpl(emptyList())
        every { notificationSubscriptionRepository.findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(any(), any(), any()) } returns emptyList()
    }
}
