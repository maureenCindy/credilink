package com.credilink.repository

import com.credilink.entity.TaskAttachment
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TaskAttachmentRepository : JpaRepository<TaskAttachment, UUID> {
    fun findByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): List<TaskAttachment>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): TaskAttachment?
    fun countByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): Long
}
