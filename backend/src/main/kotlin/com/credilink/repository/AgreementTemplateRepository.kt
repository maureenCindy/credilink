package com.credilink.repository

import com.credilink.entity.AgreementTemplate
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface AgreementTemplateRepository : JpaRepository<AgreementTemplate, UUID> {
    fun findByTenantId(tenantId: UUID): AgreementTemplate?
}
