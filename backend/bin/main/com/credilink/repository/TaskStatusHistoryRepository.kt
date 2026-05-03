package com.credilink.repository

import com.credilink.entity.TaskStatusHistory
import org.springframework.data.jpa.repository.JpaRepository
import java.time.Instant
import java.util.UUID

interface TaskStatusHistoryRepository : JpaRepository<TaskStatusHistory, UUID> {
    fun findByTaskIdAndTenantIdOrderByChangedAtAsc(taskId: UUID, tenantId: UUID): List<TaskStatusHistory>
    fun findByTenantIdAndChangedAtBetween(tenantId: UUID, start: Instant, end: Instant): List<TaskStatusHistory>
}
