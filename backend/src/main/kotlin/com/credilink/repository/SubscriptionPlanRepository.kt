package com.credilink.repository

import com.credilink.entity.SubscriptionPlan
import com.credilink.enums.SubscriptionTier
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface SubscriptionPlanRepository : JpaRepository<SubscriptionPlan, UUID> {
    fun findByTier(tier: SubscriptionTier): SubscriptionPlan?
}
