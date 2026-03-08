package com.credilink.repository

import com.credilink.entity.KycDocument
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface KycDocumentRepository : JpaRepository<KycDocument, UUID> {
    fun findByInvestorId(investorId: UUID): List<KycDocument>
}
