package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.time.Instant
import java.util.UUID

/**
 * Tracks async report generation jobs.
 *
 * Lifecycle: QUEUED → PROCESSING → COMPLETED | FAILED
 * File stored in R2 via FileStorageService, referenced by fileKey.
 */
@Entity
@Table(name = "report_jobs")
class ReportJob {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "created_by", nullable = false)
    var createdBy: UUID? = null

    @Column(name = "report_type", nullable = false, length = 50)
    var reportType: String? = null

    @Column(name = "format", nullable = false, length = 10)
    var format: String? = null

    @Column(name = "status", nullable = false, length = 20)
    var status: String = "QUEUED"

    @Column(name = "date_from")
    var dateFrom: String? = null

    @Column(name = "date_to")
    var dateTo: String? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "fields", columnDefinition = "jsonb")
    var fields: List<String>? = null

    @Column(name = "file_key")
    var fileKey: String? = null

    @Column(name = "file_name")
    var fileName: String? = null

    @Column(name = "file_size")
    var fileSize: Long? = null

    @Column(name = "row_count")
    var rowCount: Int? = null

    @Column(name = "error_message", columnDefinition = "TEXT")
    var errorMessage: String? = null

    @Column(name = "queued_at", nullable = false)
    var queuedAt: Instant = Instant.now()

    @Column(name = "started_at")
    var startedAt: Instant? = null

    @Column(name = "completed_at")
    var completedAt: Instant? = null
}
