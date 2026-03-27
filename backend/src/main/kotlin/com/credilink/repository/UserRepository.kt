package com.credilink.repository

import com.credilink.entity.User
import com.credilink.enums.Role
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository("appUserRepository")
interface UserRepository : JpaRepository<User, UUID> {
    fun findByEmail(email: String): User?
    fun findAllByEmail(email: String): List<User>
    fun findByEmailAndTenantId(email: String, tenantId: UUID): User?
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<User>
    fun findByTenantId(tenantId: UUID): List<User>
    fun findByInviteToken(inviteToken: String): User?
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndRoleNot(tenantId: UUID, role: Role): Long
    fun existsByEmailAndTenantId(email: String, tenantId: UUID): Boolean
    fun findByGoogleId(googleId: String): User?

    fun countByStaffGroupIdAndTenantId(staffGroupId: UUID, tenantId: UUID): Long
    fun existsByIdAndIsActive(id: UUID, isActive: Boolean): Boolean

    @Modifying
    @Query("UPDATE AppUser u SET u.staffGroupId = null WHERE u.tenantId = :tenantId AND u.staffGroupId IS NOT NULL")
    fun clearStaffGroupAssignments(tenantId: UUID)
}
