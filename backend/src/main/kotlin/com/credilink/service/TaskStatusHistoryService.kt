package com.credilink.service

import com.credilink.entity.Task
import com.credilink.entity.TaskStatusHistory
import com.credilink.enums.TaskStatus
import com.credilink.repository.TaskStatusHistoryRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class TaskStatusHistoryService(
    private val taskStatusHistoryRepository: TaskStatusHistoryRepository
) {

    @Transactional
    fun recordStatusChange(task: Task, fromStatus: TaskStatus?, toStatus: TaskStatus, changedBy: UUID?) {
        val entry = TaskStatusHistory().apply {
            this.taskId = task.id
            this.tenantId = task.tenantId
            this.fromStatus = fromStatus?.name
            this.toStatus = toStatus.name
            this.changedBy = changedBy
            this.changedAt = Instant.now()
        }
        taskStatusHistoryRepository.save(entry)
    }

    fun getHistory(taskId: UUID, tenantId: UUID): List<TaskStatusHistory> {
        return taskStatusHistoryRepository.findByTaskIdAndTenantIdOrderByChangedAtAsc(taskId, tenantId)
    }
}
