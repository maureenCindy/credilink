package com.credilink.service

import com.credilink.enums.AuditAction
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import com.credilink.specification.TaskSearchSpecification
import com.opencsv.CSVWriter
import org.springframework.stereotype.Service
import java.io.StringWriter
import java.util.UUID

@Service
class TaskExportService(
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository,
    private val auditService: AuditService
) {

    fun exportCsv(
        tenantId: UUID,
        userId: UUID,
        status: TaskStatus? = null,
        priority: TaskPriority? = null,
        category: TaskCategory? = null,
        search: String? = null
    ): ByteArray {
        val spec = TaskSearchSpecification(
            tenantId = tenantId,
            search = search,
            status = status,
            priority = priority,
            category = category,
            parentOnly = false
        ).toSpec()
        val tasks = taskRepository.findAll(spec)

        // Cache user names
        val userIds = (tasks.mapNotNull { it.assignedTo } + tasks.mapNotNull { it.assignedBy }).distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        val sw = StringWriter()
        val writer = CSVWriter(sw)

        writer.writeNext(arrayOf(
            "Title", "Description", "Assigned To", "Priority", "Status",
            "Category", "Due Date", "Created At", "Completed At"
        ))

        tasks.forEach { task ->
            writer.writeNext(arrayOf(
                task.title ?: "",
                task.description ?: "",
                task.assignedTo?.let { userMap[it] } ?: "",
                task.priority?.name ?: "",
                task.status?.name ?: "",
                task.category?.name ?: "",
                task.dueDate?.toString() ?: "",
                task.createdAt?.toString() ?: "",
                task.completedAt?.toString() ?: ""
            ))
        }
        writer.close()

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.EXPORT,
            entityType = "Task",
            description = "Exported ${tasks.size} task(s) as CSV"
        )

        return sw.toString().toByteArray(Charsets.UTF_8)
    }
}
