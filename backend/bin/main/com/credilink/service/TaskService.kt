package com.credilink.service

import com.credilink.dto.request.CreateTaskRequest
import com.credilink.dto.request.UpdateTaskRequest
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.TaskResponse
import com.credilink.dto.response.TaskSummaryResponse
import com.credilink.entity.Task
import com.credilink.entity.TaskReminder
import com.credilink.enums.AuditAction
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationType
import com.credilink.enums.TaskClosureReason
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.exception.BadRequestException
import com.credilink.repository.LoanRepository
import com.credilink.repository.TaskAttachmentRepository
import com.credilink.repository.TaskCommentRepository
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.specification.TaskSearchSpecification
import com.credilink.permission.ResponseShaper
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.UUID

@Service
class TaskService(
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository,
    private val loanRepository: LoanRepository,
    private val lenderRepository: com.credilink.repository.LenderRepository,
    private val notificationService: NotificationService,
    private val auditService: AuditService,
    private val taskCommentRepository: TaskCommentRepository,
    private val taskReminderRepository: TaskReminderRepository,
    private val taskAttachmentRepository: TaskAttachmentRepository,
    private val tenantRepository: TenantRepository,
    private val portfolioMemberRepository: com.credilink.repository.PortfolioMemberRepository,
    private val lenderPaymentMethodService: LenderPaymentMethodService,
    private val taskStatusHistoryService: TaskStatusHistoryService,
    private val notificationEventPublisher: NotificationEventPublisher,
) {

    @Transactional(readOnly = true)
    fun getTasks(
        tenantId: UUID,
        search: String?,
        status: TaskStatus?,
        priority: TaskPriority?,
        assignedTo: UUID?,
        loanId: UUID?,
        pageable: Pageable,
        parentOnly: Boolean = false,
        category: TaskCategory? = null,
        masker: ResponseShaper = ResponseShaper.OWNER_BYPASS,
        assignedRole: String? = null,
        portfolioId: UUID? = null,
        includeUnassigned: Boolean = false,
        /** When true, restrict to active tasks with dueDate < today — drives the "Overdue" pill. */
        overdue: Boolean = false,
        /** When true, restrict to OPEN + IN_PROGRESS — drives /tasks/my so the list matches the pill count. */
        activeOnly: Boolean = false,
    ): Pair<List<TaskResponse>, PaginationInfo> {
        val spec = TaskSearchSpecification(
            tenantId = tenantId,
            search = search,
            status = status,
            priority = priority,
            assignedTo = assignedTo,
            loanId = loanId,
            category = category,
            parentOnly = parentOnly,
            assignedRole = assignedRole,
            portfolioId = portfolioId,
            includeUnassigned = includeUnassigned,
            overdue = overdue,
            activeOnly = activeOnly,
        ).toSpec()
        val page = taskRepository.findAll(spec, pageable)
        val responses = enrichTaskResponses(page.content, masker)
        val pagination = PaginationInfo(
            page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
        )
        return Pair(responses, pagination)
    }

    @Transactional(readOnly = true)
    fun getTask(id: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")
        return enrichTaskResponse(task, masker)
    }

    @Transactional(readOnly = true)
    fun getSubTasks(parentTaskId: UUID, tenantId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): List<TaskResponse> {
        taskRepository.findByIdAndTenantId(parentTaskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")
        val subTasks = taskRepository.findByParentTaskIdAndTenantId(parentTaskId, tenantId)
        return enrichTaskResponses(subTasks, masker)
    }

    @Transactional
    fun createTask(tenantId: UUID, request: CreateTaskRequest, createdBy: UUID): TaskResponse {
        val requestedRoles = request.assignedRoles?.filter { it.isNotBlank() }?.distinct() ?: emptyList()
        // Both assignedTo and assignedRoles are optional. A task with neither is "free-for-all" —
        // anyone with the claim permission can pick it up.

        val task = Task().apply {
            this.tenantId = tenantId
            title = request.title
            description = request.description
            assignedTo = request.assignedTo?.let { UUID.fromString(it) }
            assignedRoles = requestedRoles.toMutableList()
            loanId = request.loanId?.let { UUID.fromString(it) }
            paymentId = request.paymentId?.takeIf { it.isNotBlank() }?.let { UUID.fromString(it) }
            lenderId = request.lenderId?.takeIf { it.isNotBlank() }?.let { UUID.fromString(it) }
            // If no deadline is supplied, default to 7 days out so every task has a
            // commitment we can measure on-time completion against.
            dueDate = request.dueDate?.takeIf { it.isNotBlank() }?.let { LocalDate.parse(it) }
                ?: LocalDate.now().plusDays(7)
            priority = TaskPriority.valueOf(request.priority)
            parentTaskId = request.parentTaskId?.let { UUID.fromString(it) }
            category = request.category?.let { TaskCategory.valueOf(it) }
        }
        val saved = taskRepository.save(task)

        taskStatusHistoryService.recordStatusChange(saved, null, saved.status, createdBy)

        // Create reminder if task has a due date
        if (saved.dueDate != null) {
            createTaskReminder(saved, tenantId)
        }

        // Notify the assignee (individual) or group members
        val loanCode = saved.loanId?.let { loanRepository.findById(it).orElse(null)?.loanCode }
        val msg = if (loanCode != null) {
            "You have been assigned a task: ${saved.title} (Loan: $loanCode)"
        } else {
            "You have been assigned a task: ${saved.title}"
        }

        val savedAssignee = saved.assignedTo
        if (savedAssignee != null && savedAssignee != createdBy) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = savedAssignee,
                type = NotificationType.TASK_ASSIGNED,
                title = "New Task Assigned",
                message = msg,
                referenceType = "TASK",
                referenceId = saved.id
            )
        }
        // Role-assigned tasks are visible to all role members — no individual notification needed

        auditService.log(
            tenantId = tenantId,
            userId = createdBy,
            action = AuditAction.CREATE,
            entityType = "Task",
            entityId = saved.id,
            description = "Created task: ${saved.title}"
        )

        // Subscription-based notifications. Direct notify above is unconditional + targeted at
        // the assignee; this opens the door for an Owner subscribed to TASK_CREATED to also
        // get a heads-up. Portfolio context resolves via loan.portfolio.id (custom tasks with
        // no loan don't fire — they're rare and don't have a clear portfolio scope anyway).
        val portfolioId = saved.loanId?.let { loanRepository.findById(it).orElse(null)?.portfolio?.id }
        if (portfolioId != null) {
            val taskEvent = if (saved.assignedTo != null) NotificationEventType.TASK_ASSIGNED else NotificationEventType.TASK_CREATED
            notificationEventPublisher.publish(
                tenantId = tenantId,
                portfolioId = portfolioId,
                eventType = taskEvent,
                title = "Task created: ${saved.title}",
                message = if (loanCode != null) "New task on loan $loanCode." else "New task.",
                referenceType = "Task",
                referenceId = saved.id,
                taskAssignedTo = saved.assignedTo,
            )
        }

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun updateTask(id: UUID, tenantId: UUID, request: UpdateTaskRequest, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val previousAssignee = task.assignedTo

        // Selective update — only update fields that are provided
        request.title?.let { task.title = it }
        request.description?.let { task.description = it }
        // assignedTo: a non-null value updates; pass an empty string to clear (unassign).
        request.assignedTo?.let { task.assignedTo = if (it.isBlank()) null else UUID.fromString(it) }
        // assignedRoles: null means "no change"; non-null (even empty list) replaces wholesale.
        request.assignedRoles?.let { roles ->
            task.assignedRoles.clear()
            task.assignedRoles.addAll(roles.filter { it.isNotBlank() }.distinct())
        }
        request.loanId?.let { task.loanId = if (it.isBlank()) null else UUID.fromString(it) }
        request.paymentId?.let { task.paymentId = if (it.isBlank()) null else UUID.fromString(it) }
        request.lenderId?.let { task.lenderId = if (it.isBlank()) null else UUID.fromString(it) }
        request.dueDate?.let { task.dueDate = LocalDate.parse(it) }
        request.priority?.let { task.priority = TaskPriority.valueOf(it) }
        request.category?.let { task.category = if (it.isBlank()) null else TaskCategory.valueOf(it) }

        // Status revert: if the assignee changed and the task was IN_PROGRESS,
        // flip back to OPEN. An unassigned task cannot be "in progress", and a new
        // assignee should make their own decision to start.
        val statusRevertedFrom: TaskStatus? = if (task.assignedTo != previousAssignee && task.status == TaskStatus.IN_PROGRESS) {
            task.status = TaskStatus.OPEN
            TaskStatus.IN_PROGRESS
        } else null

        val saved = taskRepository.save(task)

        if (statusRevertedFrom != null) {
            taskStatusHistoryService.recordStatusChange(saved, statusRevertedFrom, TaskStatus.OPEN, userId)
        }

        // Notify new assignee if changed
        val newAssignee = saved.assignedTo
        if (newAssignee != null && newAssignee != previousAssignee && newAssignee != userId) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = newAssignee,
                type = NotificationType.TASK_ASSIGNED,
                title = "Task Reassigned",
                message = "You have been assigned a task: ${saved.title}",
                referenceType = "TASK",
                referenceId = saved.id
            )
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Task",
            entityId = saved.id,
            description = "Updated task: ${saved.title}"
        )

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun reassignTask(id: UUID, tenantId: UUID, request: com.credilink.dto.request.ReassignTaskRequest, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val requestedRoles = request.assignedRoles?.filter { it.isNotBlank() }?.distinct() ?: emptyList()
        if (request.assignedTo == null && requestedRoles.isEmpty()) {
            throw BadRequestException("Must specify a user or at least one role to reassign to")
        }

        task.assignedTo = request.assignedTo?.let { if (it.isBlank()) null else UUID.fromString(it) }
        task.assignedRoles.clear()
        task.assignedRoles.addAll(requestedRoles)

        // Reset to OPEN if reassigned
        val oldStatus = task.status
        if (task.status == TaskStatus.IN_PROGRESS) {
            task.status = TaskStatus.OPEN
        }

        val saved = taskRepository.save(task)

        if (oldStatus == TaskStatus.IN_PROGRESS) {
            taskStatusHistoryService.recordStatusChange(saved, oldStatus, TaskStatus.OPEN, userId)
        }

        // Notify
        val reassignedTo = saved.assignedTo
        if (reassignedTo != null && reassignedTo != userId) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = reassignedTo,
                type = NotificationType.TASK_ASSIGNED,
                title = "Task Reassigned",
                message = "You have been assigned a task: ${saved.title}",
                referenceType = "TASK",
                referenceId = saved.id
            )
        }

        // Cascade assignment to sub-tasks
        val subTasks = taskRepository.findByParentTaskIdAndTenantId(saved.id!!, tenantId)
        for (subTask in subTasks) {
            subTask.assignedTo = saved.assignedTo
            subTask.assignedRoles.clear()
            subTask.assignedRoles.addAll(saved.assignedRoles)
            taskRepository.save(subTask)
        }

        val newAssigneeName = saved.assignedTo?.let { userRepository.findById(it).orElse(null) }
            ?.let { "${it.firstName} ${it.lastName}" }
        val assigneeDesc = newAssigneeName ?: saved.assignedRoles.joinToString(", ").ifEmpty { "unknown" }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.REASSIGN,
            entityType = "Task",
            entityId = saved.id,
            description = "Reassigned task '${saved.title}' and ${subTasks.size} sub-tasks to $assigneeDesc"
        )

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun updateStatus(
        id: UUID,
        tenantId: UUID,
        newStatus: TaskStatus,
        userId: UUID,
        closureReason: TaskClosureReason? = null,
        note: String? = null,
    ): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        if (newStatus == TaskStatus.PENDING) {
            throw BadRequestException("Cannot manually set task status to PENDING")
        }
        if (task.status == TaskStatus.PENDING && newStatus == TaskStatus.IN_PROGRESS) {
            throw BadRequestException("PENDING tasks must be activated to OPEN before starting")
        }
        // Start eligibility — only the assignee can transition OPEN → IN_PROGRESS.
        // Reassignment is the explicit path for handing the task off; admins must
        // reassign first, not silently take over via Start.
        if (newStatus == TaskStatus.IN_PROGRESS && task.status == TaskStatus.OPEN && task.assignedTo != userId) {
            throw BadRequestException("Only the assignee can start this task — claim or reassign it first")
        }

        val oldStatus = task.status
        task.status = newStatus
        if (newStatus == TaskStatus.COMPLETED) {
            task.completedAt = Instant.now()
            task.completedBy = userId
            task.closureReason = closureReason ?: TaskClosureReason.MANUALLY_COMPLETED
        } else if (newStatus == TaskStatus.CANCELLED) {
            task.completedAt = null
            task.completedBy = null
            task.closureReason = closureReason ?: TaskClosureReason.CANCELLED
        } else {
            task.completedAt = null
            task.completedBy = null
            task.closureReason = null
        }

        val saved = taskRepository.save(task)

        taskStatusHistoryService.recordStatusChange(saved, oldStatus, newStatus, userId)

        val reasonLabel = task.closureReason?.let { " (${it.name.lowercase().replace('_', ' ')})" } ?: ""
        val noteLabel = note?.takeIf { it.isNotBlank() }?.let { " — $it" } ?: ""
        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.STATUS_CHANGE,
            entityType = "Task",
            entityId = saved.id,
            description = "Changed status of '${saved.title}' from $oldStatus to $newStatus$reasonLabel$noteLabel"
        )

        // Subscription notification on completion. Auto-loan-closed cascades complete a lot of
        // tasks at once — silent is fine there since the loan-closed event already fires.
        if (newStatus == TaskStatus.COMPLETED && oldStatus != TaskStatus.COMPLETED) {
            val portfolioId = saved.loanId?.let { loanRepository.findById(it).orElse(null)?.portfolio?.id }
            if (portfolioId != null) {
                notificationEventPublisher.publish(
                    tenantId = tenantId,
                    portfolioId = portfolioId,
                    eventType = NotificationEventType.TASK_COMPLETED,
                    title = "Task completed: ${saved.title}",
                    message = "Marked complete by user.",
                    referenceType = "Task",
                    referenceId = saved.id,
                    taskAssignedTo = saved.assignedTo,
                )
            }
        }

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun deleteTask(id: UUID, tenantId: UUID, userId: UUID) {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")
        taskRepository.delete(task)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "Task",
            entityId = id,
            description = "Deleted task: ${task.title}"
        )
    }

    /**
     * @param today the local "today" the caller wants overdue/due-today computed against.
     * Pass `AnalyticsHelpers.todayIn(portfolio.timezone)` from the controller — this keeps the
     * SQL clock-aware so a user near midnight in a non-server TZ doesn't see a task pop into
     * "overdue" a day early or vanish from "due today" prematurely.
     */
    @Transactional(readOnly = true)
    fun getTaskSummary(tenantId: UUID, userId: UUID, userRole: String? = null, today: LocalDate = LocalDate.now()): TaskSummaryResponse {
        // Use leaf-task counts to exclude parent/container tasks from dashboard metrics
        val openStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
        // totalAll must match the task list page's "All" pill, which shows top-level tasks
        // (parentTaskId IS NULL). Leaf-counting it would over-count sub-tasks while skipping
        // their containers — list and pill would disagree.
        val totalAll = taskRepository.countTopLevelTasksByTenantId(tenantId)
        val activeStatusesForUnassigned = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.PENDING)
        val totalUnassigned = taskRepository.countLeafTasksByTenantIdAndAssignedToIsNullAndStatusIn(tenantId, activeStatusesForUnassigned)
        val totalPending = taskRepository.countLeafTasksByTenantIdAndStatus(tenantId, TaskStatus.PENDING)
        val totalOpen = taskRepository.countLeafTasksByTenantIdAndStatus(tenantId, TaskStatus.OPEN)
        val totalInProgress = taskRepository.countLeafTasksByTenantIdAndStatus(tenantId, TaskStatus.IN_PROGRESS)
        val totalCompleted = taskRepository.countLeafTasksByTenantIdAndStatus(tenantId, TaskStatus.COMPLETED)
        val totalOverdue = taskRepository.countLeafTasksByTenantIdAndStatusInAndDueDateBefore(
            tenantId, openStatuses, today
        )
        var myOpen = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.OPEN)
        var myInProgress = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.IN_PROGRESS)
        var myOverdue = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDateBefore(userId, tenantId, openStatuses, today)
        var myDueToday = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatusInAndDueDate(userId, tenantId, openStatuses, today)

        // Role-tagged tasks count toward "my" totals only while still unclaimed (assignedTo IS NULL).
        // Once someone claims a role-tagged task, it leaves every other role member's queue —
        // GET /tasks/my filters the same way, so the pill count must match.
        if (!userRole.isNullOrBlank()) {
            myOpen += taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus(userRole, tenantId, TaskStatus.OPEN)
            myInProgress += taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatus(userRole, tenantId, TaskStatus.IN_PROGRESS)
            myOverdue += taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDateBefore(userRole, tenantId, openStatuses, today)
            myDueToday += taskRepository.countLeafTasksByAssignedRoleUnclaimedAndTenantIdAndStatusInAndDueDate(userRole, tenantId, openStatuses, today)
        }

        return TaskSummaryResponse(
            totalPending = totalPending,
            totalOpen = totalOpen,
            totalInProgress = totalInProgress,
            totalCompleted = totalCompleted,
            totalOverdue = totalOverdue,
            totalAll = totalAll,
            totalUnassigned = totalUnassigned,
            myOpen = myOpen,
            myInProgress = myInProgress,
            myOverdue = myOverdue,
            myDueToday = myDueToday,
        )
    }

    @Transactional
    fun claimTask(id: UUID, tenantId: UUID, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        if (task.assignedTo != null) {
            throw BadRequestException("This task is already claimed")
        }
        if (task.status == TaskStatus.COMPLETED || task.status == TaskStatus.CANCELLED) {
            throw BadRequestException("Closed tasks cannot be claimed")
        }
        // If the task is role-pooled, the claimer must hold one of those roles.
        // If it has no roles set, anyone with the claim permission can take it.
        if (task.assignedRoles.isNotEmpty()) {
            val userRoleNames = portfolioMemberRepository.findByUserId(userId)
                .filter { it.status == "ACTIVE" || it.status == "ACCEPTED" }
                .mapNotNull { it.portfolioRole?.name }
                .toSet()
            if (task.assignedRoles.none { it in userRoleNames }) {
                throw BadRequestException("You don't hold a role assigned to this task")
            }
        }

        // Pure assignment change — does NOT touch status (Start is a separate action).
        task.assignedTo = userId
        val saved = taskRepository.save(task)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.CLAIM,
            entityType = "Task",
            entityId = saved.id,
            description = "Claimed task '${saved.title}'"
        )

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun bulkReassign(tenantId: UUID, request: com.credilink.dto.request.BulkReassignRequest, userId: UUID): Int {
        val requestedRoles = request.assignedRoles?.filter { it.isNotBlank() }?.distinct() ?: emptyList()
        if (request.assignedTo == null && requestedRoles.isEmpty()) {
            throw BadRequestException("Must specify a user or at least one role to reassign to")
        }
        var count = 0
        for (taskIdStr in request.taskIds) {
            val taskId = UUID.fromString(taskIdStr)
            val task = taskRepository.findByIdAndTenantId(taskId, tenantId) ?: continue
            task.assignedTo = request.assignedTo?.let { if (it.isBlank()) null else UUID.fromString(it) }
            task.assignedRoles.clear()
            task.assignedRoles.addAll(requestedRoles)
            val bulkOldStatus = task.status
            if (task.status == TaskStatus.IN_PROGRESS) {
                task.status = TaskStatus.OPEN
            }
            taskRepository.save(task)
            if (bulkOldStatus == TaskStatus.IN_PROGRESS) {
                taskStatusHistoryService.recordStatusChange(task, bulkOldStatus, TaskStatus.OPEN, userId)
            }
            auditService.log(
                tenantId = tenantId,
                userId = userId,
                action = AuditAction.REASSIGN,
                entityType = "Task",
                entityId = task.id,
                description = "Bulk reassigned task '${task.title}'"
            )
            count++
        }
        return count
    }

    fun createTaskReminder(task: Task, tenantId: UUID) {
        // Reminders are recipient-bound (task_reminders.user_id is NOT NULL). With no assignee
        // there's no recipient — skip silently. A user-set reminder via POST /tasks/{id}/reminders
        // will still succeed because that path uses the caller's userId.
        val assignee = task.assignedTo ?: return

        val tenant = tenantRepository.findById(tenantId).orElse(null) ?: return
        val daysBefore = tenant.taskReminderDaysBefore.toLong()
        val tz = ZoneId.of(tenant.timezone)
        val dueDate = task.dueDate ?: return
        val reminderDate = dueDate.minusDays(daysBefore)
        val scheduledAt = reminderDate.atTime(LocalTime.of(8, 0)).atZone(tz).toInstant()

        if (scheduledAt.isBefore(Instant.now())) return

        val reminder = TaskReminder().apply {
            this.tenantId = tenantId
            this.taskId = task.id
            this.userId = assignee
            this.scheduledAt = scheduledAt
            this.channel = NotificationChannel.IN_APP
        }
        taskReminderRepository.save(reminder)
    }

    private fun enrichTaskResponses(tasks: List<Task>, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): List<TaskResponse> {
        if (tasks.isEmpty()) return emptyList()

        val tenantId = tasks.first().tenantId ?: throw IllegalStateException("Task tenantId must not be null")
        val taskIds = tasks.mapNotNull { it.id }

        // Batch-fetch all referenced users
        val allUserIds = (tasks.mapNotNull { it.assignedTo } +
            tasks.mapNotNull { it.completedBy }).distinct()
        val userMap = if (allUserIds.isNotEmpty()) {
            userRepository.findAllById(allUserIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        // Batch-fetch loans
        val loanIds = tasks.mapNotNull { it.loanId }.distinct()
        val loanMap = if (loanIds.isNotEmpty()) {
            loanRepository.findAllById(loanIds).associateBy { it.id!! }
        } else emptyMap()

        // Batch-fetch directly-linked lenders (independent of any loan link).
        val lenderIds = tasks.mapNotNull { it.lenderId }.distinct()
        val lenderNameMap: Map<UUID, String> = if (lenderIds.isNotEmpty()) {
            lenderRepository.findAllById(lenderIds).associate { it.id!! to lenderDisplayName(it) }
        } else emptyMap()

        // Batch-fetch sub-task counts
        val subTaskCountMap = if (taskIds.isNotEmpty()) {
            taskRepository.countByParentTaskIdsAndTenantId(taskIds, tenantId)
                .associate { (it[0] as UUID) to (it[1] as Long) }
        } else emptyMap()

        val completedSubTaskCountMap = if (subTaskCountMap.isNotEmpty()) {
            taskRepository.countByParentTaskIdsAndTenantIdAndStatus(
                subTaskCountMap.keys, tenantId, TaskStatus.COMPLETED
            ).associate { (it[0] as UUID) to (it[1] as Long) }
        } else emptyMap()

        // Batch-fetch comment and attachment counts
        val commentCountMap = if (taskIds.isNotEmpty()) {
            taskCommentRepository.countByTaskIdsAndTenantId(taskIds, tenantId)
                .associate { (it[0] as UUID) to (it[1] as Long) }
        } else emptyMap()

        val attachmentCountMap = if (taskIds.isNotEmpty()) {
            taskAttachmentRepository.countByTaskIdsAndTenantId(taskIds, tenantId)
                .associate { (it[0] as UUID) to (it[1] as Long) }
        } else emptyMap()

        // Batch-fetch payment instructions for REPAYMENT tasks
        val repaymentTasks = tasks.filter { it.category == TaskCategory.REPAYMENT && it.loanId != null }
        val paymentInstructionsMap = mutableMapOf<UUID, PaymentInstructionsResponse>()
        for (task in repaymentTasks) {
            val loan = loanMap[task.loanId]
            if (loan != null) {
                loan.lender?.id?.let { lenderId ->
                    if (!paymentInstructionsMap.containsKey(task.id)) {
                        val instructions = lenderPaymentMethodService.getPaymentInstructions(lenderId, tenantId)
                        if (instructions != null) {
                            paymentInstructionsMap[task.id!!] = instructions
                        }
                    }
                }
            }
        }

        return tasks.map { task ->
            task.toResponse(
                assignedToName = task.assignedTo?.let { userMap[it] },
                loanCode = task.loanId?.let { loanMap[it]?.loanCode },
                lenderName = task.lenderId?.let { lenderNameMap[it] },
                completedByName = task.completedBy?.let { userMap[it] },
                subTaskCount = subTaskCountMap[task.id] ?: 0L,
                completedSubTaskCount = completedSubTaskCountMap[task.id] ?: 0L,
                commentCount = commentCountMap[task.id] ?: 0L,
                attachmentCount = attachmentCountMap[task.id] ?: 0L,
                paymentInstructions = paymentInstructionsMap[task.id],
                masker = masker
            )
        }
    }

    private fun lenderDisplayName(l: com.credilink.entity.Lender): String =
        l.companyName?.takeIf { it.isNotBlank() }
            ?: listOfNotNull(l.firstName, l.surname).joinToString(" ").trim().ifBlank { l.lenderCode ?: "" }

    private fun enrichTaskResponse(task: Task, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): TaskResponse {
        val assignedToUser = task.assignedTo?.let { userRepository.findById(it).orElse(null) }
        val loan = task.loanId?.let { loanRepository.findById(it).orElse(null) }
        val directLender = task.lenderId?.let { lenderRepository.findById(it).orElse(null) }
        val completedByUser = task.completedBy?.let { userRepository.findById(it).orElse(null) }
        val taskTenantId = task.tenantId ?: throw IllegalStateException("Task tenantId must not be null")
        val subTaskCount = taskRepository.countByParentTaskIdAndTenantId(task.id!!, taskTenantId)
        val completedSubTaskCount = if (subTaskCount > 0) {
            taskRepository.countByParentTaskIdAndTenantIdAndStatus(task.id!!, taskTenantId, TaskStatus.COMPLETED)
        } else 0L
        val commentCount = taskCommentRepository.countByTaskIdAndTenantId(task.id!!, taskTenantId)
        val attachmentCount = taskAttachmentRepository.countByTaskIdAndTenantId(task.id!!, taskTenantId)
        val reminderTotalCount = taskReminderRepository.countByTaskIdAndTenantId(task.id!!, taskTenantId)
        val reminderSentCount = if (reminderTotalCount > 0) {
            taskReminderRepository.countByTaskIdAndTenantIdAndSentAtIsNotNull(task.id!!, taskTenantId)
        } else 0L
        val nextReminderAt = if (reminderTotalCount > reminderSentCount) {
            taskReminderRepository
                .findFirstByTaskIdAndTenantIdAndSentAtIsNullOrderByScheduledAtAsc(task.id!!, taskTenantId)
                ?.scheduledAt?.toString()
        } else null

        // Enrich repayment tasks with payment instructions
        val paymentInstructions: PaymentInstructionsResponse? =
            if (task.category == TaskCategory.REPAYMENT && loan != null) {
                loan.lender?.id?.let { lenderId ->
                    lenderPaymentMethodService.getPaymentInstructions(lenderId, taskTenantId)
                }
            } else null

        return task.toResponse(
            assignedToName = assignedToUser?.let { "${it.firstName} ${it.lastName}" },
            loanCode = loan?.loanCode,
            lenderName = directLender?.let { lenderDisplayName(it) },
            completedByName = completedByUser?.let { "${it.firstName} ${it.lastName}" },
            subTaskCount = subTaskCount,
            completedSubTaskCount = completedSubTaskCount,
            commentCount = commentCount,
            attachmentCount = attachmentCount,
            paymentInstructions = paymentInstructions,
            reminderTotalCount = reminderTotalCount,
            reminderSentCount = reminderSentCount,
            nextReminderAt = nextReminderAt,
            masker = masker
        )
    }
}
