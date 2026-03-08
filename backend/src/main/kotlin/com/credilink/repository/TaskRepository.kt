package com.credilink.repository

import com.credilink.entity.Task
import com.credilink.enums.TaskStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TaskRepository : JpaRepository<Task, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByAssignedToAndTenantId(assignedTo: UUID, tenantId: UUID, pageable: Pageable): Page<Task>
    fun countByAssignedToAndStatus(assignedTo: UUID, status: TaskStatus): Long
}
