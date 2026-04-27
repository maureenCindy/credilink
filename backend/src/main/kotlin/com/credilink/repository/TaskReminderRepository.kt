package com.credilink.repository

import com.credilink.entity.TaskReminder
import org.springframework.data.jpa.repository.JpaRepository
import java.time.Instant
import java.util.UUID

interface TaskReminderRepository : JpaRepository<TaskReminder, UUID> {
    fun findByScheduledAtBeforeAndSentAtIsNull(now: Instant): List<TaskReminder>
    fun deleteByTaskId(taskId: UUID)
    fun findByTaskIdAndTenantIdOrderByScheduledAtAsc(taskId: UUID, tenantId: UUID): List<TaskReminder>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): TaskReminder?
    fun countByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): Long
    fun countByTaskIdAndTenantIdAndSentAtIsNotNull(taskId: UUID, tenantId: UUID): Long
    fun findFirstByTaskIdAndTenantIdAndSentAtIsNullOrderByScheduledAtAsc(taskId: UUID, tenantId: UUID): TaskReminder?
}
