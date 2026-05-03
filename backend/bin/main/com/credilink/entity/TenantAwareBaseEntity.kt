package com.credilink.entity

import jakarta.persistence.Column
import jakarta.persistence.MappedSuperclass
import java.util.UUID

@MappedSuperclass
abstract class TenantAwareBaseEntity : BaseEntity() {

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null
}
