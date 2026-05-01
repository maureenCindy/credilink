package com.credilink.service

import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.TaskAttachmentRepository
import com.credilink.repository.TaskCommentRepository
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.enums.TaskStatus
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

/**
 * Pins TaskService.getTaskSummary's contract:
 *  1. `myDueToday` reflects exactly tasks assigned to the user (or unclaimed for their role)
 *     with dueDate equal to the supplied "today".
 *  2. The `today` parameter actually drives the SQL — pass a different date and the queries
 *     re-fire against that date. This is what makes the dashboard timezone-aware: the
 *     controller hands in `AnalyticsHelpers.todayIn(portfolio.timezone)`.
 *  3. Role-tagged unclaimed tasks add to the user's totals, but only when a non-blank role
 *     is supplied (Owners pass null/blank and don't get role-pile-on).
 */
class TaskServiceSummaryTest {

    private val taskRepository = mockk<TaskRepository>(relaxed = true)
    private val userRepository = mockk<UserRepository>()
    private val loanRepository = mockk<LoanRepository>()
    private val lenderRepository = mockk<LenderRepository>()
    private val notificationService = mockk<NotificationService>()
    private val auditService = mockk<AuditService>()
    private val taskCommentRepository = mockk<TaskCommentRepository>()
    private val taskReminderRepository = mockk<TaskReminderRepository>()
    private val taskAttachmentRepository = mockk<TaskAttachmentRepository>()
    private val tenantRepository = mockk<TenantRepository>()
    private val portfolioMemberRepository = mockk<PortfolioMemberRepository>()
    private val lenderPaymentMethodService = mockk<LenderPaymentMethodService>()
    private val taskStatusHistoryService = mockk<TaskStatusHistoryService>()
    private val notificationEventPublisher = mockk<NotificationEventPublisher>()

    private val service = TaskService(
        taskRepository,
        userRepository,
        loanRepository,
        lenderRepository,
        notificationService,
        auditService,
        taskCommentRepository,
        taskReminderRepository,
        taskAttachmentRepository,
        tenantRepository,
        portfolioMemberRepository,
        lenderPaymentMethodService,
        taskStatusHistoryService,
        notificationEventPublisher,
    )

    private val tenantId = UUID.randomUUID()
    private val userId = UUID.randomUUID()

    @Test
    fun `myDueToday counts user-assigned tasks due on the supplied today`() {
        val today = LocalDate.of(2025, 6, 15)
        stubTotalsAsZero()
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.OPEN) } returns 3L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.IN_PROGRESS) } returns 1L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(userId, tenantId, any(), today) } returns 2L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(userId, tenantId, any(), today) } returns 4L

        val summary = service.getTaskSummary(tenantId, userId, userRole = null, today = today)

        assertThat(summary.myOpen).isEqualTo(3L)
        assertThat(summary.myInProgress).isEqualTo(1L)
        assertThat(summary.myOverdue).isEqualTo(2L)
        assertThat(summary.myDueToday).isEqualTo(4L)
    }

    @Test
    fun `today parameter drives the SQL — passing a different date refires with that date`() {
        // The point: if a portfolio is in Asia/Tokyo and the server is in UTC, the controller
        // passes a different LocalDate than LocalDate.now() — this test pins that the supplied
        // value is what reaches the repository.
        val tokyoToday = LocalDate.of(2025, 12, 31)
        stubTotalsAsZero()
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(any(), any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(any(), any(), any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(any(), any(), any(), any()) } returns 0L

        service.getTaskSummary(tenantId, userId, userRole = null, today = tokyoToday)

        verify { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(userId, tenantId, any(), tokyoToday) }
        verify { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(userId, tenantId, any(), tokyoToday) }
    }

    @Test
    fun `role-unclaimed tasks add to my totals when role is non-blank`() {
        val today = LocalDate.of(2025, 6, 15)
        stubTotalsAsZero()
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.OPEN) } returns 2L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.IN_PROGRESS) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(userId, tenantId, any(), today) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(userId, tenantId, any(), today) } returns 1L

        // Role-pile-on: 5 OPEN unclaimed tasks tagged with this role + 3 due-today.
        every { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus("Finance", tenantId, TaskStatus.OPEN) } returns 5L
        every { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus("Finance", tenantId, TaskStatus.IN_PROGRESS) } returns 0L
        every { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDateBefore("Finance", tenantId, any(), today) } returns 0L
        every { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDate("Finance", tenantId, any(), today) } returns 3L

        val summary = service.getTaskSummary(tenantId, userId, userRole = "Finance", today = today)

        assertThat(summary.myOpen).isEqualTo(7L)        // 2 user + 5 role-unclaimed
        assertThat(summary.myDueToday).isEqualTo(4L)    // 1 user + 3 role-unclaimed
    }

    @Test
    fun `null userRole skips role-unclaimed counting — Owners don't get role pile-on`() {
        // Tenant Owners don't sit in any portfolio_role, so userRole is null. The service must
        // skip the role-unclaimed queries entirely; if it tried to call them with null, the
        // SQL :role binding would error.
        val today = LocalDate.of(2025, 6, 15)
        stubTotalsAsZero()
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(any(), any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(any(), any(), any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(any(), any(), any(), any()) } returns 0L

        service.getTaskSummary(tenantId, userId, userRole = null, today = today)

        verify(exactly = 0) { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus(any(), any(), any()) }
        verify(exactly = 0) { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDateBefore(any(), any(), any(), any()) }
        verify(exactly = 0) { taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDate(any(), any(), any(), any()) }
    }

    /** Tenant-wide totals aren't the focus here; just stub them so they don't blow up. */
    private fun stubTotalsAsZero() {
        every { taskRepository.countTopLevelTasksByTenantId(any()) } returns 0L
        every { taskRepository.countLeafTasksByTenantIdAndAssignedToIsNullAndStatusIn(any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByTenantIdAndStatus(any(), any()) } returns 0L
        every { taskRepository.countLeafTasksByTenantIdAndStatusInAndDueDateBefore(any(), any(), any()) } returns 0L
    }
}
