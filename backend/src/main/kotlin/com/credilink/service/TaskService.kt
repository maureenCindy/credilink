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
import com.credilink.enums.NotificationType
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.exception.BadRequestException
import com.credilink.repository.LoanRepository
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.StaffGroupRepository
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
    private val notificationService: NotificationService,
    private val auditService: AuditService,
    private val staffGroupMemberRepository: StaffGroupMemberRepository,
    private val staffGroupRepository: StaffGroupRepository,
    private val taskCommentRepository: TaskCommentRepository,
    private val taskReminderRepository: TaskReminderRepository,
    private val taskAttachmentRepository: TaskAttachmentRepository,
    private val tenantRepository: TenantRepository,
    private val investorPaymentMethodService: InvestorPaymentMethodService,
    private val taskStatusHistoryService: TaskStatusHistoryService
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
        assignedGroupIds: List<UUID>? = null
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
            assignedGroupIds = assignedGroupIds,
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
        if (request.assignedTo == null && request.assignedGroupId == null) {
            throw BadRequestException("Task must be assigned to a user or a group")
        }

        val task = Task().apply {
            this.tenantId = tenantId
            title = request.title
            description = request.description
            assignedTo = request.assignedTo?.let { UUID.fromString(it) }
            assignedBy = createdBy
            assignedGroupId = request.assignedGroupId?.let { UUID.fromString(it) }
            loanId = request.loanId?.let { UUID.fromString(it) }
            dueDate = request.dueDate?.let { LocalDate.parse(it) }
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
        val savedGroupId = saved.assignedGroupId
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
        } else if (savedGroupId != null) {
            // Notify all group members
            val members = staffGroupMemberRepository.findByGroupId(savedGroupId)
            members.forEach { member ->
                val memberId = member.userId
                if (memberId != null && memberId != createdBy) {
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = memberId,
                        type = NotificationType.TASK_ASSIGNED,
                        title = "New Group Task",
                        message = msg,
                        referenceType = "TASK",
                        referenceId = saved.id
                    )
                }
            }
        }

        auditService.log(
            tenantId = tenantId,
            userId = createdBy,
            action = AuditAction.CREATE,
            entityType = "Task",
            entityId = saved.id,
            description = "Created task: ${saved.title}"
        )

        return enrichTaskResponse(saved)
    }

    @Transactional
    fun updateTask(id: UUID, tenantId: UUID, request: UpdateTaskRequest, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        if (request.assignedTo == null && request.assignedGroupId == null) {
            throw BadRequestException("Task must be assigned to a user or a group")
        }

        val previousAssignee = task.assignedTo
        val previousGroupId = task.assignedGroupId
        task.title = request.title
        task.description = request.description
        task.assignedTo = request.assignedTo?.let { UUID.fromString(it) }
        task.assignedGroupId = request.assignedGroupId?.let { UUID.fromString(it) }
        task.loanId = request.loanId?.let { UUID.fromString(it) }
        task.dueDate = request.dueDate?.let { LocalDate.parse(it) }
        task.priority = TaskPriority.valueOf(request.priority)
        request.category?.let { task.category = if (it.isBlank()) null else TaskCategory.valueOf(it) }

        // Reset claim if assignment changed
        if (task.assignedTo != previousAssignee || task.assignedGroupId != previousGroupId) {
            task.claimedBy = null
            task.claimedAt = null
        }

        val saved = taskRepository.save(task)

        // Notify new assignee if changed
        val newAssignee = saved.assignedTo
        val newGroupId = saved.assignedGroupId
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
        } else if (newGroupId != null && newGroupId != previousGroupId) {
            val members = staffGroupMemberRepository.findByGroupId(newGroupId)
            members.forEach { member ->
                val memberId = member.userId
                if (memberId != null && memberId != userId) {
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = memberId,
                        type = NotificationType.TASK_ASSIGNED,
                        title = "Group Task Reassigned",
                        message = "A task has been assigned to your group: ${saved.title}",
                        referenceType = "TASK",
                        referenceId = saved.id
                    )
                }
            }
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

        if (request.assignedTo == null && request.assignedGroupId == null) {
            throw BadRequestException("Must specify a user or group to reassign to")
        }

        task.assignedTo = request.assignedTo?.let { UUID.fromString(it) }
        task.assignedGroupId = request.assignedGroupId?.let { UUID.fromString(it) }
        task.claimedBy = null
        task.claimedAt = null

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
        val reassignedGroupId = saved.assignedGroupId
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
        } else if (reassignedGroupId != null) {
            val members = staffGroupMemberRepository.findByGroupId(reassignedGroupId)
            members.forEach { member ->
                val memberId = member.userId
                if (memberId != null && memberId != userId) {
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = memberId,
                        type = NotificationType.TASK_ASSIGNED,
                        title = "Task Reassigned to Group",
                        message = "A task has been assigned to your group: ${saved.title}",
                        referenceType = "TASK",
                        referenceId = saved.id
                    )
                }
            }
        }

        // Cascade assignment to sub-tasks
        val subTasks = taskRepository.findByParentTaskIdAndTenantId(saved.id!!, tenantId)
        for (subTask in subTasks) {
            subTask.assignedTo = saved.assignedTo
            subTask.assignedGroupId = saved.assignedGroupId
            subTask.claimedBy = null
            subTask.claimedAt = null
            taskRepository.save(subTask)
        }

        val newAssigneeName = saved.assignedTo?.let { userRepository.findById(it).orElse(null) }
            ?.let { "${it.firstName} ${it.lastName}" }
        val newGroupName = saved.assignedGroupId?.let { staffGroupRepository.findById(it).orElse(null)?.name }
        val assigneeDesc = newAssigneeName ?: newGroupName ?: "unknown"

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
    fun updateStatus(id: UUID, tenantId: UUID, newStatus: TaskStatus, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        if (newStatus == TaskStatus.PENDING) {
            throw BadRequestException("Cannot manually set task status to PENDING")
        }
        if (task.status == TaskStatus.PENDING && newStatus == TaskStatus.IN_PROGRESS) {
            throw BadRequestException("PENDING tasks must be activated to OPEN before starting")
        }

        val oldStatus = task.status
        task.status = newStatus
        if (newStatus == TaskStatus.COMPLETED) {
            task.completedAt = Instant.now()
            task.completedBy = userId
        } else {
            task.completedAt = null
            task.completedBy = null
        }

        val saved = taskRepository.save(task)

        taskStatusHistoryService.recordStatusChange(saved, oldStatus, newStatus, userId)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.STATUS_CHANGE,
            entityType = "Task",
            entityId = saved.id,
            description = "Changed status of '${saved.title}' from $oldStatus to $newStatus"
        )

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

    @Transactional(readOnly = true)
    fun getTaskSummary(tenantId: UUID, userId: UUID, userGroupIds: List<UUID> = emptyList()): TaskSummaryResponse {
        // Use leaf-task counts to exclude parent/container tasks from dashboard metrics
        val today = LocalDate.now()
        val openStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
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

        // Include group-assigned tasks in "my" counts
        if (userGroupIds.isNotEmpty()) {
            myOpen += taskRepository.countLeafTasksByAssignedGroupIdInAndTenantIdAndStatus(userGroupIds, tenantId, TaskStatus.OPEN)
            myInProgress += taskRepository.countLeafTasksByAssignedGroupIdInAndTenantIdAndStatus(userGroupIds, tenantId, TaskStatus.IN_PROGRESS)
            myOverdue += taskRepository.countLeafTasksByAssignedGroupIdInAndTenantIdAndStatusInAndDueDateBefore(userGroupIds, tenantId, openStatuses, today)
        }

        return TaskSummaryResponse(
            totalPending = totalPending,
            totalOpen = totalOpen,
            totalInProgress = totalInProgress,
            totalCompleted = totalCompleted,
            totalOverdue = totalOverdue,
            myOpen = myOpen,
            myInProgress = myInProgress,
            myOverdue = myOverdue
        )
    }

    @Transactional
    fun claimTask(id: UUID, tenantId: UUID, userId: UUID): TaskResponse {
        val task = taskRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val groupId = task.assignedGroupId
            ?: throw BadRequestException("This task is not a group task")

        if (task.claimedBy != null) {
            throw BadRequestException("This task has already been claimed")
        }

        if (task.status != TaskStatus.OPEN) {
            throw BadRequestException("Only OPEN tasks can be claimed")
        }

        // Verify user is a member of the assigned group
        if (!staffGroupMemberRepository.existsByGroupMembership(groupId, userId)) {
            throw BadRequestException("You are not a member of the assigned group")
        }

        task.claimedBy = userId
        task.claimedAt = Instant.now()
        task.status = TaskStatus.IN_PROGRESS

        val saved = taskRepository.save(task)

        taskStatusHistoryService.recordStatusChange(saved, TaskStatus.OPEN, TaskStatus.IN_PROGRESS, userId)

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
        if (request.assignedTo == null && request.assignedGroupId == null) {
            throw BadRequestException("Must specify a user or group to reassign to")
        }
        var count = 0
        for (taskIdStr in request.taskIds) {
            val taskId = UUID.fromString(taskIdStr)
            val task = taskRepository.findByIdAndTenantId(taskId, tenantId) ?: continue
            task.assignedTo = request.assignedTo?.let { UUID.fromString(it) }
            task.assignedGroupId = request.assignedGroupId?.let { UUID.fromString(it) }
            task.claimedBy = null
            task.claimedAt = null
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
            this.userId = task.assignedTo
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
            tasks.mapNotNull { it.assignedBy } +
            tasks.mapNotNull { it.claimedBy } +
            tasks.mapNotNull { it.completedBy }).distinct()
        val userMap = if (allUserIds.isNotEmpty()) {
            userRepository.findAllById(allUserIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        // Batch-fetch loans
        val loanIds = tasks.mapNotNull { it.loanId }.distinct()
        val loanMap = if (loanIds.isNotEmpty()) {
            loanRepository.findAllById(loanIds).associateBy { it.id!! }
        } else emptyMap()

        // Batch-fetch groups
        val groupIds = tasks.mapNotNull { it.assignedGroupId }.distinct()
        val groupMap = if (groupIds.isNotEmpty()) {
            staffGroupRepository.findAllById(groupIds).associate { it.id!! to it.name }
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
                loan.investor?.id?.let { investorId ->
                    if (!paymentInstructionsMap.containsKey(task.id)) {
                        val instructions = investorPaymentMethodService.getPaymentInstructions(investorId, tenantId)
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
                assignedByName = task.assignedBy?.let { userMap[it] },
                loanCode = task.loanId?.let { loanMap[it]?.loanCode },
                assignedGroupName = task.assignedGroupId?.let { groupMap[it] },
                claimedByName = task.claimedBy?.let { userMap[it] },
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

    private fun enrichTaskResponse(task: Task, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): TaskResponse {
        val assignedToUser = task.assignedTo?.let { userRepository.findById(it).orElse(null) }
        val assignedByUser = task.assignedBy?.let { userRepository.findById(it).orElse(null) }
        val loan = task.loanId?.let { loanRepository.findById(it).orElse(null) }
        val groupName = task.assignedGroupId?.let { staffGroupRepository.findById(it).orElse(null)?.name }
        val claimedByUser = task.claimedBy?.let { userRepository.findById(it).orElse(null) }
        val completedByUser = task.completedBy?.let { userRepository.findById(it).orElse(null) }
        val taskTenantId = task.tenantId ?: throw IllegalStateException("Task tenantId must not be null")
        val subTaskCount = taskRepository.countByParentTaskIdAndTenantId(task.id!!, taskTenantId)
        val completedSubTaskCount = if (subTaskCount > 0) {
            taskRepository.countByParentTaskIdAndTenantIdAndStatus(task.id!!, taskTenantId, TaskStatus.COMPLETED)
        } else 0L
        val commentCount = taskCommentRepository.countByTaskIdAndTenantId(task.id!!, taskTenantId)
        val attachmentCount = taskAttachmentRepository.countByTaskIdAndTenantId(task.id!!, taskTenantId)

        // Enrich repayment tasks with payment instructions
        val paymentInstructions: PaymentInstructionsResponse? =
            if (task.category == TaskCategory.REPAYMENT && loan != null) {
                loan.investor?.id?.let { investorId ->
                    investorPaymentMethodService.getPaymentInstructions(investorId, taskTenantId)
                }
            } else null

        return task.toResponse(
            assignedToName = assignedToUser?.let { "${it.firstName} ${it.lastName}" },
            assignedByName = assignedByUser?.let { "${it.firstName} ${it.lastName}" },
            loanCode = loan?.loanCode,
            assignedGroupName = groupName,
            claimedByName = claimedByUser?.let { "${it.firstName} ${it.lastName}" },
            completedByName = completedByUser?.let { "${it.firstName} ${it.lastName}" },
            subTaskCount = subTaskCount,
            completedSubTaskCount = completedSubTaskCount,
            commentCount = commentCount,
            attachmentCount = attachmentCount,
            paymentInstructions = paymentInstructions,
            masker = masker
        )
    }
}
