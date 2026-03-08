package com.credilink.entity

import com.credilink.enums.KycDocumentType
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "kyc_documents")
class KycDocument : TenantAwareBaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "investor_id", nullable = false)
    var investor: Investor? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", nullable = false)
    var documentType: KycDocumentType? = null

    @Column(name = "file_name", nullable = false, length = 255)
    var fileName: String? = null

    @Column(name = "file_path", nullable = false, length = 500)
    var filePath: String? = null

    @Column(name = "file_size")
    var fileSize: Long? = null

    @Column(name = "mime_type", length = 50)
    var mimeType: String? = null

    @Column(name = "uploaded_at", nullable = false)
    var uploadedAt: Instant? = null

    @Column(name = "uploaded_by", nullable = false)
    var uploadedBy: UUID? = null
}
