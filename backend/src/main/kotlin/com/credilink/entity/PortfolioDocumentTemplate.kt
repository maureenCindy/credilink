package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "portfolio_document_templates",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "document_type"])]
)
class PortfolioDocumentTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "document_type", nullable = false, length = 50)
    var documentType: String = ""

    @Column(name = "handling_mode", nullable = false, length = 20)
    var handlingMode: String = "DISABLED"

    @Column(name = "template_file_name", length = 255)
    var templateFileName: String? = null

    @Column(name = "template_file_path", length = 500)
    var templateFilePath: String? = null

    @Column(name = "template_uploaded_at")
    var templateUploadedAt: Instant? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now()
}
