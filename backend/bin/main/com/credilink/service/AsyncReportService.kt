package com.credilink.service

import com.credilink.dto.request.GenerateReportRequest
import com.credilink.entity.ReportJob
import com.credilink.enums.AuditAction
import com.credilink.enums.NotificationType
import com.credilink.repository.ReportJobRepository
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

/**
 * Handles async report generation.
 *
 * Flow:
 * 1. Controller calls `queueReport()` — creates QUEUED job, returns immediately
 * 2. `processReport()` runs on the reportExecutor thread pool
 * 3. Uses existing `ReportService.generateReport()` for actual data generation
 * 4. Stores file in R2 via `FileStorageService`
 * 5. Sends in-app notification when complete
 *
 * **Senior-level pattern**: The `@Async` method runs in a separate transaction
 * (Spring proxies the call). The job entity is saved as QUEUED in the caller's
 * transaction, then updated to PROCESSING/COMPLETED in the async thread's own
 * transaction. This prevents the async thread from seeing uncommitted state.
 */
@Service
class AsyncReportService(
    private val reportJobRepository: ReportJobRepository,
    private val reportService: ReportService,
    private val fileStorageService: FileStorageService,
    private val notificationService: NotificationService,
    private val auditService: AuditService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun queueReport(tenantId: UUID, request: GenerateReportRequest, userId: UUID): ReportJob {
        val job = ReportJob().apply {
            this.tenantId = tenantId
            this.createdBy = userId
            this.reportType = request.type
            this.format = request.format.uppercase()
            this.dateFrom = request.dateFrom
            this.dateTo = request.dateTo
            this.fields = request.fields
            this.status = "QUEUED"
            this.queuedAt = Instant.now()
        }
        val saved = reportJobRepository.save(job)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.CREATE,
            entityType = "ReportJob",
            entityId = saved.id,
            description = "Queued ${request.type} report in ${request.format} format"
        )

        return saved
    }

    /**
     * Processes a queued report job asynchronously.
     * Called after the queueReport transaction commits.
     */
    @Async("reportExecutor")
    fun processReport(jobId: UUID, tenantId: UUID, userId: UUID) {
        val job = reportJobRepository.findByIdAndTenantId(jobId, tenantId)
        if (job == null) {
            log.error("Report job not found: {}", jobId)
            return
        }

        // Mark as PROCESSING
        job.status = "PROCESSING"
        job.startedAt = Instant.now()
        reportJobRepository.save(job)

        try {
            val request = GenerateReportRequest(
                type = job.reportType!!,
                format = job.format!!,
                dateFrom = job.dateFrom,
                dateTo = job.dateTo,
                fields = job.fields
            )

            // Generate the report bytes using existing synchronous service
            val (bytes, _) = reportService.generateReport(tenantId, request, userId)

            // Determine filename
            val extension = when (job.format) {
                "CSV" -> "csv"
                "XLSX" -> "xlsx"
                else -> "bin"
            }
            val fileName = "${job.reportType!!.lowercase()}_${System.currentTimeMillis()}.$extension"

            // Store in R2
            val fileKey = fileStorageService.storeBytes(bytes, tenantId, "reports", fileName)

            // Mark as COMPLETED
            job.status = "COMPLETED"
            job.completedAt = Instant.now()
            job.fileKey = fileKey
            job.fileName = fileName
            job.fileSize = bytes.size.toLong()
            reportJobRepository.save(job)

            // Notify user
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = userId,
                type = NotificationType.SYSTEM_ALERT,
                title = "Report Ready",
                message = "Your ${job.reportType} report is ready for download.",
                referenceType = "ReportJob",
                referenceId = job.id
            )

            auditService.log(
                tenantId = tenantId,
                userId = userId,
                action = AuditAction.EXPORT,
                entityType = "ReportJob",
                entityId = job.id,
                description = "Completed ${job.reportType} report (${bytes.size} bytes)"
            )

            log.info("Report job {} completed: {} bytes", jobId, bytes.size)

        } catch (e: Exception) {
            log.error("Report job {} failed", jobId, e)

            job.status = "FAILED"
            job.completedAt = Instant.now()
            job.errorMessage = e.message?.take(500)
            reportJobRepository.save(job)

            notificationService.sendInApp(
                tenantId = tenantId,
                userId = userId,
                type = NotificationType.SYSTEM_ALERT,
                title = "Report Failed",
                message = "Your ${job.reportType} report could not be generated. Please try again.",
                referenceType = "ReportJob",
                referenceId = job.id
            )
        }
    }
}
