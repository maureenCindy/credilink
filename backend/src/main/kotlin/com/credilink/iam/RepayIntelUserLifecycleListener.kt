package com.credilink.iam

import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import dev.mpofusindie.iam.spi.IamUserLifecycleListener
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Syncs IAM user lifecycle events back to RepayIntel's domain User entity.
 *
 * When IAM deactivates or deletes a user, the corresponding RepayIntel User
 * must also be updated to maintain consistency. The link between IAM User and
 * RepayIntel User is via IAM User.externalId = RepayIntel User.id.
 */
@Component
class RepayIntelUserLifecycleListener(
    private val userRepository: UserRepository
) : IamUserLifecycleListener {

    private val log = LoggerFactory.getLogger(javaClass)

    override fun onUserDeactivated(user: User, tenant: Tenant) {
        val appUser = findAppUser(user) ?: return
        appUser.isActive = false
        appUser.status = "Suspended"
        appUser.statusReason = "Deactivated via IAM"
        userRepository.save(appUser)
        log.info("RepayIntel user {} deactivated (synced from IAM)", appUser.email)
    }

    override fun onUserDeleted(user: User, tenant: Tenant) {
        val appUser = findAppUser(user) ?: return
        appUser.isActive = false
        appUser.status = "Deleted"
        appUser.statusReason = "Deleted via IAM"
        userRepository.save(appUser)
        log.info("RepayIntel user {} soft-deleted (synced from IAM)", appUser.email)
    }

    private fun findAppUser(iamUser: User): com.credilink.entity.User? {
        val externalId = iamUser.externalId ?: return null
        return try {
            userRepository.findById(UUID.fromString(externalId)).orElse(null)
        } catch (e: IllegalArgumentException) {
            log.warn("Invalid externalId for IAM user {}: {}", iamUser.email, externalId)
            null
        }
    }
}
