package com.credilink.iam

import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import dev.mpofusindie.iam.spi.IamJwtClaimsEnricher
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Enriches IAM-issued JWTs with RepayIntel domain claims.
 *
 * IAM's JWT includes standard claims (sub, tid, roles). This enricher adds
 * RepayIntel-specific data so controllers don't need extra DB lookups:
 *
 * - crediUserId: RepayIntel User.id (linked via IAM User.externalId)
 * - crediRole: RepayIntel role (OWNER, STAFF, LENDER)
 * - lenderId: if user is a LENDER, their lender profile ID
 * - subscriptionTier: tenant's subscription tier (STARTER, PROFESSIONAL, ENTERPRISE)
 * - onboardingCompleted: whether tenant has completed onboarding
 */
@Component
class RepayIntelClaimsEnricher(
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository
) : IamJwtClaimsEnricher {

    private val log = LoggerFactory.getLogger(javaClass)

    override fun enrich(claims: MutableMap<String, Any>, user: User, tenant: Tenant) {
        val externalId = user.externalId ?: return

        val crediUser = try {
            userRepository.findById(UUID.fromString(externalId)).orElse(null)
        } catch (e: IllegalArgumentException) {
            log.warn("Invalid externalId format for IAM user {}: {}", user.email, externalId)
            return
        }

        if (crediUser == null) {
            log.debug("No RepayIntel user found for externalId: {}", externalId)
            return
        }

        claims["crediUserId"] = crediUser.id.toString()
        claims["crediRole"] = crediUser.role?.name ?: "STAFF"
        crediUser.lenderId?.let { claims["lenderId"] = it.toString() }

        val crediTenant = tenantRepository.findById(tenant.id!!).orElse(null)
        crediTenant?.let {
            claims["subscriptionTier"] = it.subscriptionTier?.name ?: "STARTER"
            claims["onboardingCompleted"] = it.onboardingCompleted ?: false
        }
    }
}
