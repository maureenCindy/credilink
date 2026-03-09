package com.credilink.repository

import com.credilink.entity.StaffGroup
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface StaffGroupRepository : JpaRepository<StaffGroup, UUID> {
    fun findByTenantId(tenantId: UUID): List<StaffGroup>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): StaffGroup?
    fun existsByNameAndTenantId(name: String, tenantId: UUID): Boolean
}
