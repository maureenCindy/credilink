package com.credilink.repository

import com.credilink.entity.Task
import com.credilink.enums.TaskStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.time.LocalDate
import java.util.UUID

interface TaskRepository : JpaRepository<Task, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByTenantIdAndStatus(tenantId: UUID, status: TaskStatus, pageable: Pageable): Page<Task>
    fun findByAssignedToAndTenantId(assignedTo: UUID, tenantId: UUID, pageable: Pageable): Page<Task>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Task?
    fun countByTenantIdAndStatus(tenantId: UUID, status: TaskStatus): Long
    fun countByAssignedToAndStatus(assignedTo: UUID, status: TaskStatus): Long
    fun countByAssignedToAndTenantIdAndStatus(assignedTo: UUID, tenantId: UUID, status: TaskStatus): Long
    fun countByTenantIdAndStatusInAndDueDateBefore(tenantId: UUID, statuses: List<TaskStatus>, date: LocalDate): Long
    fun findByDueDateBetweenAndStatusIn(startDate: LocalDate, endDate: LocalDate, statuses: List<TaskStatus>): List<Task>
}
