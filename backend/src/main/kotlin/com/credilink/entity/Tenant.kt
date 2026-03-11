package com.credilink.entity

import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "tenants")
class Tenant : BaseEntity() {

    @Column(name = "name", nullable = false, length = 255)
    var name: String? = null

    @Column(name = "slug", nullable = false, unique = true, length = 100)
    var slug: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "subscription_tier", nullable = false)
    var subscriptionTier: SubscriptionTier = SubscriptionTier.STARTER

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: TenantStatus = TenantStatus.ACTIVE

    @Column(name = "owner_user_id")
    var ownerUserId: UUID? = null

    @Column(name = "preferred_currency", length = 3)
    var preferredCurrency: String = "USD"

    @Column(name = "country", length = 50)
    var country: String? = null

    @Column(name = "phone", length = 20)
    var phone: String? = null

    @Column(name = "auto_send_agreement", nullable = false)
    var autoSendAgreement: Boolean = true
}
