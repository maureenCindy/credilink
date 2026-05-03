package com.credilink.repository

import com.credilink.entity.Task
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Query
import java.time.LocalDate
import java.util.UUID

interface TaskRepository : JpaRepository<Task, UUID>, JpaSpecificationExecutor<Task> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByTenantIdAndStatus(tenantId: UUID, status: TaskStatus, pageable: Pageable): Page<Task>
    fun findByAssignedToAndTenantId(assignedTo: UUID, tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByLoanIdAndTenantId(loanId: UUID, tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Task?
    fun countByTenantIdAndStatus(tenantId: UUID, status: TaskStatus): Long
    fun countByAssignedToAndStatus(assignedTo: UUID, status: TaskStatus): Long
    fun countByAssignedToAndTenantIdAndStatus(assignedTo: UUID, tenantId: UUID, status: TaskStatus): Long
    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status = :status")
    fun countByAssignedRoleAndTenantIdAndStatus(role: String, tenantId: UUID, status: TaskStatus): Long
    fun countByTenantIdAndStatusInAndDueDateBefore(tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long
    fun findByDueDateBetweenAndStatusIn(startDate: LocalDate, endDate: LocalDate, statuses: List<TaskStatus>): List<Task>
    fun countByParentTaskIdAndTenantId(parentTaskId: UUID, tenantId: UUID): Long
    fun countByParentTaskIdAndTenantIdAndStatus(parentTaskId: UUID, tenantId: UUID, status: TaskStatus): Long
    fun findByParentTaskIdAndTenantId(parentTaskId: UUID, tenantId: UUID): List<Task>
    fun findByLoanIdAndTenantIdAndParentTaskIdIsNull(loanId: UUID, tenantId: UUID): List<Task>
    fun findByLoanIdAndTenantIdAndCategoryAndStatusIn(loanId: UUID, tenantId: UUID, category: TaskCategory, statuses: List<TaskStatus>): List<Task>
    fun findByLoanIdAndDueDateAndCategory(loanId: UUID, dueDate: LocalDate, category: TaskCategory): Task?
    fun findByRepaymentScheduleIdAndAutomationRuleId(repaymentScheduleId: UUID, automationRuleId: UUID): Task?
    fun findByTenantIdAndDueDate(tenantId: UUID, dueDate: LocalDate): List<Task>
    fun findByLoanIdAndAutomationRuleName(loanId: UUID, automationRuleName: String): List<Task>
    fun findByTenantIdAndStatusAndCategoryAndDueDateLessThanEqual(
        tenantId: UUID, status: TaskStatus, category: TaskCategory, date: LocalDate
    ): List<Task>
    fun findByTenantIdAndCreatedAtBetween(tenantId: UUID, start: java.time.Instant, end: java.time.Instant): List<Task>
    fun countByAssignedToAndTenantIdAndStatusInAndDueDateBefore(assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long
    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate < :date")
    fun countByAssignedRoleAndTenantIdAndStatusInAndDueDateBefore(role: String, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    fun countByAssignedToAndTenantIdAndStatusInAndDueDateBetween(assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, start: LocalDate, end: LocalDate): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate BETWEEN :start AND :end")
    fun countByAssignedRoleAndTenantIdAndStatusInAndDueDateBetween(role: String, tenantId: UUID, statuses: List<TaskStatus>, start: LocalDate, end: LocalDate): Long

    fun findByAssignedToAndTenantIdAndStatusInOrderByDueDateAsc(assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, pageable: Pageable): Page<Task>

    @Query("SELECT t FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId")
    fun findByAssignedRoleAndTenantId(role: String, tenantId: UUID, pageable: Pageable): Page<Task>

    // Summary counts excluding parent tasks (tasks that have children)
    @Query("SELECT COUNT(t) FROM Task t WHERE t.tenantId = :tenantId AND t.status = :status AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByTenantIdAndStatus(tenantId: UUID, status: TaskStatus): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate < :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByTenantIdAndStatusInAndDueDateBefore(tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status = :status AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedToAndTenantIdAndStatus(assignedTo: UUID, tenantId: UUID, status: TaskStatus): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status = :status AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedRoleAndTenantIdAndStatus(role: String, tenantId: UUID, status: TaskStatus): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate < :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate = :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate < :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedRoleAndTenantIdAndStatusInAndDueDateBefore(role: String, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    /**
     * Role-tagged tasks that are still claimable (assignedTo IS NULL). Mirrors the predicate
     * used by GET /tasks/my so the My Tasks pill count matches what the list endpoint returns.
     */
    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.assignedTo IS NULL AND t.tenantId = :tenantId AND t.status = :status AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus(role: String, tenantId: UUID, status: TaskStatus): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.assignedTo IS NULL AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate < :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDateBefore(role: String, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    @Query("SELECT COUNT(t) FROM Task t WHERE :role MEMBER OF t.assignedRoles AND t.assignedTo IS NULL AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate = :date AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDate(role: String, tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long

    /** Total leaf-task count for the tenant — used by the "All" pill to match the unfiltered list. */
    @Query("SELECT COUNT(t) FROM Task t WHERE t.tenantId = :tenantId AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByTenantId(tenantId: UUID): Long

    /**
     * Top-level task count (parentTaskId IS NULL). Use this when the count needs to match what
     * the list endpoint shows — the task list page filters with parentOnly=true, so the "All"
     * pill should count the same set: every top-level task, including containers.
     */
    @Query("SELECT COUNT(t) FROM Task t WHERE t.tenantId = :tenantId AND t.parentTaskId IS NULL")
    fun countTopLevelTasksByTenantId(tenantId: UUID): Long

    /** Active (open/in-progress/pending) leaf tasks with no individual assignee — the claimable work pool. */
    @Query("SELECT COUNT(t) FROM Task t WHERE t.tenantId = :tenantId AND t.assignedTo IS NULL AND t.status IN :statuses AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)")
    fun countLeafTasksByTenantIdAndAssignedToIsNullAndStatusIn(tenantId: UUID, statuses: List<TaskStatus>): Long


    // Batch count queries for N+1 fix
    @Query("SELECT t.parentTaskId, COUNT(t) FROM Task t WHERE t.parentTaskId IN :parentIds AND t.tenantId = :tenantId GROUP BY t.parentTaskId")
    fun countByParentTaskIdsAndTenantId(parentIds: Collection<UUID>, tenantId: UUID): List<Array<Any>>

    @Query("SELECT t.parentTaskId, COUNT(t) FROM Task t WHERE t.parentTaskId IN :parentIds AND t.tenantId = :tenantId AND t.status = :status GROUP BY t.parentTaskId")
    fun countByParentTaskIdsAndTenantIdAndStatus(parentIds: Collection<UUID>, tenantId: UUID, status: TaskStatus): List<Array<Any>>

    // ── Combined aggregate queries to reduce round-trips ──

    /** Returns rows of [status, count] for leaf tasks assigned to a user, grouped by status. */
    @Query(
        "SELECT t.status, COUNT(t) FROM Task t " +
        "WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status IN :statuses " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id) " +
        "GROUP BY t.status"
    )
    fun countLeafTasksByAssignedToAndTenantIdGroupByStatus(
        assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>
    ): List<Array<Any>>

    /** Returns rows of [status, count] for leaf tasks assigned to a role, grouped by status. */
    @Query(
        "SELECT t.status, COUNT(t) FROM Task t " +
        "WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id) " +
        "GROUP BY t.status"
    )
    fun countLeafTasksByAssignedRoleAndTenantIdGroupByStatus(
        role: String, tenantId: UUID, statuses: List<TaskStatus>
    ): List<Array<Any>>

    /** Returns [overdueCount, dueSoonCount] for tasks assigned to a user in a single query. */
    @Query(
        "SELECT " +
        "  SUM(CASE WHEN t.dueDate < :today THEN 1 ELSE 0 END), " +
        "  SUM(CASE WHEN t.dueDate BETWEEN :today AND :weekEnd THEN 1 ELSE 0 END) " +
        "FROM Task t " +
        "WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status IN :statuses " +
        "AND t.dueDate <= :weekEnd"
    )
    fun countOverdueAndDueSoonByAssignedTo(
        assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, today: LocalDate, weekEnd: LocalDate
    ): Array<Any>

    /** Returns [overdueCount, dueSoonCount] for tasks assigned to a role in a single query. */
    @Query(
        "SELECT " +
        "  SUM(CASE WHEN t.dueDate < :today THEN 1 ELSE 0 END), " +
        "  SUM(CASE WHEN t.dueDate BETWEEN :today AND :weekEnd THEN 1 ELSE 0 END) " +
        "FROM Task t " +
        "WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses " +
        "AND t.dueDate <= :weekEnd"
    )
    fun countOverdueAndDueSoonByAssignedRole(
        role: String, tenantId: UUID, statuses: List<TaskStatus>, today: LocalDate, weekEnd: LocalDate
    ): Array<Any>

    // ── Calendar queries (leaf tasks with dueDate in range) ──

    @Query(
        "SELECT t FROM Task t " +
        "WHERE t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate BETWEEN :start AND :end " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)"
    )
    fun findLeafTasksByTenantIdAndDueDateBetweenAndStatusIn(
        tenantId: UUID, statuses: List<TaskStatus>, start: LocalDate, end: LocalDate
    ): List<Task>

    @Query(
        "SELECT t FROM Task t " +
        "WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate BETWEEN :start AND :end " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)"
    )
    fun findLeafTasksByAssignedToAndTenantIdAndDueDateBetweenAndStatusIn(
        assignedTo: UUID, tenantId: UUID, statuses: List<TaskStatus>, start: LocalDate, end: LocalDate
    ): List<Task>

    @Query(
        "SELECT t FROM Task t " +
        "WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId AND t.status IN :statuses AND t.dueDate BETWEEN :start AND :end " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)"
    )
    fun findLeafTasksByAssignedRoleAndTenantIdAndDueDateBetweenAndStatusIn(
        role: String, tenantId: UUID, statuses: List<TaskStatus>, start: LocalDate, end: LocalDate
    ): List<Task>

    /** Count leaf tasks completed by user within a date range. */
    @Query(
        "SELECT COUNT(t) FROM Task t " +
        "WHERE t.assignedTo = :assignedTo AND t.tenantId = :tenantId AND t.status = com.credilink.enums.TaskStatus.COMPLETED " +
        "AND t.completedAt BETWEEN :start AND :end " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)"
    )
    fun countLeafCompletedByAssignedToAndTenantIdAndCompletedAtBetween(
        assignedTo: UUID, tenantId: UUID, start: java.time.Instant, end: java.time.Instant
    ): Long

    /** Count claimable tasks: OPEN, unassigned leaf tasks for a role. */
    @Query(
        "SELECT COUNT(t) FROM Task t " +
        "WHERE :role MEMBER OF t.assignedRoles AND t.tenantId = :tenantId " +
        "AND t.status = com.credilink.enums.TaskStatus.OPEN AND t.assignedTo IS NULL " +
        "AND NOT EXISTS (SELECT 1 FROM Task c WHERE c.parentTaskId = t.id)"
    )
    fun countClaimableByRole(role: String, tenantId: UUID): Long

    /** Returns [totalDueTasks, overdueTasks] for health score in a single query. */
    @Query(
        "SELECT " +
        "  SUM(CASE WHEN t.status IN :allStatuses THEN 1 ELSE 0 END), " +
        "  SUM(CASE WHEN t.status IN :overdueStatuses THEN 1 ELSE 0 END) " +
        "FROM Task t " +
        "WHERE t.tenantId = :tenantId AND t.dueDate < :date AND t.status IN :allStatuses"
    )
    fun countDueAndOverdueByTenantId(
        tenantId: UUID, allStatuses: List<TaskStatus>, overdueStatuses: List<TaskStatus>, date: LocalDate
    ): Array<Any>

    // Portfolio-scoped queries (Task -> Loan -> Portfolio via loanId join)
    @Query(value = "SELECT t.* FROM tasks t INNER JOIN loans l ON t.loan_id = l.id WHERE t.tenant_id = :tenantId AND l.portfolio_id = :portfolioId ORDER BY t.created_at DESC",
           countQuery = "SELECT COUNT(t.id) FROM tasks t INNER JOIN loans l ON t.loan_id = l.id WHERE t.tenant_id = :tenantId AND l.portfolio_id = :portfolioId",
           nativeQuery = true)
    fun findTasksForPortfolio(tenantId: UUID, portfolioId: UUID, pageable: Pageable): Page<Task>

    @Query(value = "SELECT t.* FROM tasks t INNER JOIN loans l ON t.loan_id = l.id WHERE t.id = :id AND t.tenant_id = :tenantId AND l.portfolio_id = :portfolioId",
           nativeQuery = true)
    fun findTaskForPortfolio(id: UUID, tenantId: UUID, portfolioId: UUID): Task?

    @Query(value = "SELECT COUNT(t.id) FROM tasks t INNER JOIN loans l ON t.loan_id = l.id WHERE l.portfolio_id = :portfolioId",
           nativeQuery = true)
    fun countTasksForPortfolio(portfolioId: UUID): Long

    @Query(value = "SELECT COUNT(t.id) FROM tasks t INNER JOIN loans l ON t.loan_id = l.id WHERE l.portfolio_id = :portfolioId AND t.status = :status",
           nativeQuery = true)
    fun countTasksForPortfolioByStatus(portfolioId: UUID, status: String): Long
}
