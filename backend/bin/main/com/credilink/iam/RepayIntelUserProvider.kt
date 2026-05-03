package com.credilink.iam

import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.spi.IamUserProvider
import dev.mpofusindie.iam.spi.IamUserView
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Bridges RepayIntel's users table to IAM's auth service.
 *
 * IAM calls this SPI for user lookup during JWT validation and
 * authentication. RepayIntel's `users` table is the single source of truth.
 */
@Component
class RepayIntelUserProvider(
    private val userRepository: UserRepository
) : IamUserProvider {

    override fun findByTenantIdAndEmail(tenantId: UUID, email: String): IamUserView? {
        val user = userRepository.findByEmailAndTenantId(email, tenantId) ?: return null
        return user.toIamView()
    }

    override fun findById(id: UUID): IamUserView? {
        val user = userRepository.findById(id).orElse(null) ?: return null
        return user.toIamView()
    }

    private fun com.credilink.entity.User.toIamView() = object : IamUserView {
        override val id = this@toIamView.id!!
        override val tenantId = this@toIamView.tenantId!!
        override val email = this@toIamView.email ?: ""
        override val firstName = this@toIamView.firstName
        override val lastName = this@toIamView.lastName
        override val isActive = this@toIamView.isActive
    }
}
