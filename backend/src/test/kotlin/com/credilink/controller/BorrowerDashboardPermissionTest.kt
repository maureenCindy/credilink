package com.credilink.controller

import com.credilink.entity.Loan
import com.credilink.entity.Portfolio
import com.credilink.entity.RepaymentSchedule
import com.credilink.entity.Task
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskStatus
import com.credilink.repository.AuditLogRepository
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import com.credilink.service.StaffPermissionService
import dev.mpofusindie.iam.security.IamUserDetails
import io.mockk.every
import io.mockk.mockk
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.data.domain.PageImpl
import org.springframework.data.domain.Pageable
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

/**
 * Pins the dashboard's permission-gating contract: every entity-bound metric and upcoming-event
 * kind must be null/absent on the wire when the caller lacks visibility. This is a real
 * data-leak surface — if the gating breaks, DevTools-savvy STAFF users can read OWNER-only
 * numbers from the JSON response even though the UI hides them.
 *
 * Mocked at the controller boundary (same trade-off as AnalyticsControllerCurrencyTest):
 * doesn't catch JPA query bugs or auth-config regressions, but pins the controller's wiring
 * cheaply and quickly.
 */
class BorrowerDashboardPermissionTest {

    private val loanRepository = mockk<LoanRepository>()
    private val lenderRepository = mockk<LenderRepository>()
    private val repaymentScheduleRepository = mockk<RepaymentScheduleRepository>()
    private val paymentRepository = mockk<PaymentRepository>()
    private val taskRepository = mockk<TaskRepository>()
    private val auditLogRepository = mockk<AuditLogRepository>()
    private val userRepository = mockk<UserRepository>()
    private val staffPermissionService = mockk<StaffPermissionService>()
    private val portfolioRepository = mockk<PortfolioRepository>()

    private val controller = BorrowerDashboardController(
        loanRepository,
        lenderRepository,
        repaymentScheduleRepository,
        paymentRepository,
        taskRepository,
        auditLogRepository,
        userRepository,
        staffPermissionService,
        portfolioRepository,
    )

    private val tenantId = UUID.randomUUID()
    private val portfolioId = UUID.randomUUID()
    private val userId = UUID.randomUUID()

    @BeforeEach
    fun authenticate() {
        // Stamp a STAFF principal so AuthContext.current() resolves. Tests then opt into
        // permissions via staffPermissionService stubs — not via the role string — which mirrors
        // how the controller actually gates, and lets each test pick its own permission shape.
        val details = mockk<IamUserDetails>()
        every { details.userId } returns userId
        every { details.tenantId } returns tenantId
        every { details.username } returns "staff@test.com"
        every { details.authorities } returns listOf(SimpleGrantedAuthority("ROLE_STAFF"))
        SecurityContextHolder.getContext().authentication =
            UsernamePasswordAuthenticationToken(details, null, emptyList())
    }

    @AfterEach
    fun cleanup() {
        SecurityContextHolder.clearContext()
    }

    @Test
    fun `caller without repayments visibility gets null on every repayment KPI`() {
        // The leak this guards: under the old all-public response, a STAFF user without
        // repayments:View Schedule could read overdueAmount / dueThisWeek / dueThisMonth from
        // the JSON in DevTools even though the UI hid the tiles.
        val portfolio = portfolio(timezone = "UTC")
        val activeLoan = loan(currency = "USD", principal = "1000")
        val overdueSchedule = schedule(loan = activeLoan, dueDate = LocalDate.now().minusDays(5), status = RepaymentStatus.OVERDUE, expected = "150")

        stubBaseRepos(portfolio, listOf(activeLoan), listOf(overdueSchedule))
        permitAll(false) // no permissions of any kind

        val body = controller.getDashboard(portfolioId).body!!.data!!

        assertThat(body.metrics.overdueAmount).isNull()
        assertThat(body.metrics.overdueCount).isNull()
        assertThat(body.metrics.dueThisWeek).isNull()
        assertThat(body.metrics.dueThisMonth).isNull()
        assertThat(body.metrics.dueThisMonthOriginal).isNull()
    }

    @Test
    fun `caller with payments View (no repayments) still sees repayment KPIs — the OR fallback`() {
        // The KpiStrip treats payments:View as a fallback for repayments:View Schedule because
        // a payment-recorder needs to see what's overdue. This pins that contract on the
        // backend so the UI's gating matches.
        val portfolio = portfolio(timezone = "UTC")
        val loan = loan(currency = "USD", principal = "1000")
        val overdueSched = schedule(loan = loan, dueDate = LocalDate.now().minusDays(2), status = RepaymentStatus.OVERDUE, expected = "200")

        stubBaseRepos(portfolio, listOf(loan), listOf(overdueSched))
        permitAll(false)
        every { staffPermissionService.hasAccess(userId, tenantId, any(), "payments", "View") } returns true

        val body = controller.getDashboard(portfolioId).body!!.data!!

        assertThat(body.metrics.overdueAmount).isNotNull()
        assertThat(body.metrics.overdueCount).isEqualTo(1)
    }

    @Test
    fun `caller without loans View List gets null on loansMaturingThisMonth`() {
        val portfolio = portfolio(timezone = "UTC")
        val today = LocalDate.now()
        val loan = loan(currency = "USD", principal = "1000").apply { maturityDate = today.plusDays(5) }

        stubBaseRepos(portfolio, listOf(loan), emptyList())
        permitAll(false)

        val body = controller.getDashboard(portfolioId).body!!.data!!

        assertThat(body.metrics.loansMaturingThisMonth).isNull()
    }

    @Test
    fun `upcoming events — TASK kind only when caller has tasks visibility (via task scoping)`() {
        // Tasks reach the upcoming list only via the existing task-fetch logic, which is gated
        // separately. A staff user with no admin flag and no assigned tasks gets none.
        val portfolio = portfolio(timezone = "UTC")
        stubBaseRepos(portfolio, emptyList(), emptyList())
        permitAll(false)

        val body = controller.getDashboard(portfolioId).body!!.data!!

        assertThat(body.upcomingEvents).isEmpty()
    }

    @Test
    fun `upcoming events — LOAN_MATURITY only ships when caller has loans View List`() {
        val portfolio = portfolio(timezone = "UTC")
        val today = LocalDate.now()
        val maturingLoan = loan(currency = "USD", principal = "1000").apply { maturityDate = today.plusDays(7) }

        stubBaseRepos(portfolio, listOf(maturingLoan), emptyList())
        permitAll(false)
        // Only loan visibility — repayment events still excluded.
        every { staffPermissionService.hasAccess(userId, tenantId, any(), "loans", "View List") } returns true

        val body = controller.getDashboard(portfolioId).body!!.data!!

        val maturityEvents = body.upcomingEvents.filter { it.kind == "LOAN_MATURITY" }
        assertThat(maturityEvents).hasSize(1)
        assertThat(maturityEvents.first().loanId).isEqualTo(maturingLoan.id)
        // Other event kinds excluded.
        assertThat(body.upcomingEvents.filter { it.kind == "REPAYMENT" }).isEmpty()
    }

    @Test
    fun `upcoming events — REPAYMENT only ships when caller has repayments View Schedule`() {
        val portfolio = portfolio(timezone = "UTC")
        val today = LocalDate.now()
        val loan = loan(currency = "USD", principal = "1000")
        val pendingSched = schedule(loan = loan, dueDate = today.plusDays(3), status = RepaymentStatus.PENDING, expected = "250")

        stubBaseRepos(portfolio, listOf(loan), listOf(pendingSched))
        permitAll(false)
        every { staffPermissionService.hasAccess(userId, tenantId, any(), "repayments", "View Schedule") } returns true

        val body = controller.getDashboard(portfolioId).body!!.data!!

        val repaymentEvents = body.upcomingEvents.filter { it.kind == "REPAYMENT" }
        assertThat(repaymentEvents).hasSize(1)
        assertThat(repaymentEvents.first().scheduleId).isEqualTo(pendingSched.id)
        assertThat(repaymentEvents.first().amount).isEqualByComparingTo(BigDecimal("250"))
        assertThat(repaymentEvents.first().currency).isEqualTo("USD")
        // No loan maturity event — caller lacks loans:View List.
        assertThat(body.upcomingEvents.filter { it.kind == "LOAN_MATURITY" }).isEmpty()
    }

    @Test
    fun `upcoming events — overdue repayments carry through outside the 14-day window`() {
        // The window is forward-looking 14 days for not-yet-due, but anything overdue must
        // surface regardless of how stale it is. Overdue-from-30-days-ago still belongs on
        // the timeline so the user can act on it.
        val portfolio = portfolio(timezone = "UTC")
        val today = LocalDate.now()
        val loan = loan(currency = "USD", principal = "1000")
        val ancient = schedule(loan = loan, dueDate = today.minusDays(30), status = RepaymentStatus.OVERDUE, expected = "150")
        val far = schedule(loan = loan, dueDate = today.plusDays(40), status = RepaymentStatus.PENDING, expected = "150")

        stubBaseRepos(portfolio, listOf(loan), listOf(ancient, far))
        permitAll(false)
        every { staffPermissionService.hasAccess(userId, tenantId, any(), "repayments", "View Schedule") } returns true

        val body = controller.getDashboard(portfolioId).body!!.data!!

        val repaymentEvents = body.upcomingEvents.filter { it.kind == "REPAYMENT" }
        assertThat(repaymentEvents).hasSize(1) // far-future row excluded; ancient kept.
        assertThat(repaymentEvents.first().status).isEqualTo("OVERDUE")
        assertThat(repaymentEvents.first().scheduleId).isEqualTo(ancient.id)
    }

    // ── Helpers ──────────────────────────────────────────────────────────────────────

    private fun portfolio(timezone: String): Portfolio = Portfolio().apply {
        this.id = portfolioId
        this.tenantId = this@BorrowerDashboardPermissionTest.tenantId
        this.name = "Test Portfolio"
        this.timezone = timezone
        this.defaultCurrency = "USD"
    }

    private fun loan(currency: String, principal: String): Loan = Loan().apply {
        this.id = UUID.randomUUID()
        this.tenantId = this@BorrowerDashboardPermissionTest.tenantId
        this.loanCode = "TST-${(1000..9999).random()}"
        this.currency = currency
        this.principalAmount = BigDecimal(principal)
        this.totalInterest = BigDecimal.ZERO
        this.status = LoanStatus.ACTIVE
        // Pin to the test portfolio so the controller's portfolio-id filter doesn't drop it.
        this.portfolio = portfolio(timezone = "UTC")
    }

    private fun schedule(loan: Loan, dueDate: LocalDate, status: RepaymentStatus, expected: String): RepaymentSchedule = RepaymentSchedule().apply {
        this.id = UUID.randomUUID()
        this.loan = loan
        this.dueDate = dueDate
        this.status = status
        this.expectedAmount = BigDecimal(expected)
    }

    /** Default-deny: any unstubbed hasAccess call returns the value of `granted`. */
    private fun permitAll(granted: Boolean) {
        every { staffPermissionService.hasAccess(any(), any(), any(), any(), any()) } returns granted
    }

    private fun stubBaseRepos(portfolio: Portfolio, activeLoans: List<Loan>, schedules: List<RepaymentSchedule>) {
        every { portfolioRepository.findByIdAndTenantId(portfolioId, tenantId) } returns portfolio
        every { loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE)) } returns activeLoans
        every { loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.DRAFT)) } returns emptyList()
        every { repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(any()) } returns schedules
        every { paymentRepository.sumAmountByTenantIdAndStatusAndApprovedAtAfter(any(), any(), any()) } returns BigDecimal.ZERO
        every { paymentRepository.countByTenantIdAndStatus(any(), any()) } returns 0L
        every { paymentRepository.findByTenantIdAndStatus(any(), any(), any()) } returns PageImpl(emptyList())
        every { taskRepository.findByTenantId(any(), any<Pageable>()) } returns PageImpl(emptyList<Task>())
        every { taskRepository.findByAssignedToAndTenantId(any(), any(), any<Pageable>()) } returns PageImpl(emptyList())
        every { taskRepository.findByAssignedRoleAndTenantId(any(), any(), any<Pageable>()) } returns PageImpl(emptyList())
        every { lenderRepository.findByTenantId(any()) } returns emptyList()
        every { auditLogRepository.findByTenantIdAndUserIdOrderByCreatedAtDesc(any(), any(), any()) } returns PageImpl(emptyList())
        every { userRepository.findById(any()) } returns java.util.Optional.empty()
    }
}
