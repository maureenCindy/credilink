package com.credilink.repository

import com.credilink.entity.TaskComment
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TaskCommentRepository : JpaRepository<TaskComment, UUID> {
    fun findByTaskIdAndTenantIdOrderByCreatedAtAsc(taskId: UUID, tenantId: UUID): List<TaskComment>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): TaskComment?
    fun countByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): Long
}
