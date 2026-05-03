package com.credilink.repository

import com.credilink.entity.ReportJob
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface ReportJobRepository : JpaRepository<ReportJob, UUID> {
    fun findByTenantIdOrderByQueuedAtDesc(tenantId: UUID, pageable: Pageable): Page<ReportJob>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): ReportJob?
    fun findByTenantIdAndStatusOrderByQueuedAtDesc(tenantId: UUID, status: String): List<ReportJob>
}
