package com.credilink.repository

import com.credilink.entity.TaskAttachment
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TaskAttachmentRepository : JpaRepository<TaskAttachment, UUID> {
    fun findByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): List<TaskAttachment>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): TaskAttachment?
    fun countByTaskIdAndTenantId(taskId: UUID, tenantId: UUID): Long

    @org.springframework.data.jpa.repository.Query("SELECT a.taskId, COUNT(a) FROM TaskAttachment a WHERE a.taskId IN :taskIds AND a.tenantId = :tenantId GROUP BY a.taskId")
    fun countByTaskIdsAndTenantId(taskIds: Collection<UUID>, tenantId: UUID): List<Array<Any>>
}
