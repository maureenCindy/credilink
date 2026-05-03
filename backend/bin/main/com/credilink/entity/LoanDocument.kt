package com.credilink.entity

import com.credilink.enums.LoanDocumentType
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "loan_documents")
class LoanDocument : TenantAwareBaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "loan_id", nullable = false)
    var loan: Loan? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", nullable = false)
    var documentType: LoanDocumentType? = null

    @Column(name = "file_name", nullable = false, length = 255)
    var fileName: String? = null

    @Column(name = "file_path", nullable = false, length = 500)
    var filePath: String? = null

    @Column(name = "uploaded_by", nullable = false)
    var uploadedBy: UUID? = null

    @Column(name = "uploaded_at", nullable = false)
    var uploadedAt: Instant? = null
}
