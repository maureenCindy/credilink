package com.credilink.repository

import com.credilink.entity.User
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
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
    fun existsByEmailAndTenantId(email: String, tenantId: UUID): Boolean
    fun existsByEmail(email: String): Boolean
    fun findByGoogleId(googleId: String): User?
    fun existsByIdAndIsActive(id: UUID, isActive: Boolean): Boolean
}
