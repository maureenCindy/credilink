package com.credilink.repository

import com.credilink.entity.User
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface UserRepository : JpaRepository<User, UUID> {
    fun findByEmail(email: String): User?
    fun findByEmailAndTenantId(email: String, tenantId: UUID): User?
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<User>
    fun findByInviteToken(inviteToken: String): User?
    fun countByTenantId(tenantId: UUID): Long
    fun existsByEmailAndTenantId(email: String, tenantId: UUID): Boolean
    fun findByPasswordResetToken(token: String): User?
    fun findByGoogleId(googleId: String): User?
}
