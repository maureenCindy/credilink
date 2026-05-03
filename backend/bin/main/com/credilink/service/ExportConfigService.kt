package com.credilink.service

import com.credilink.entity.PortfolioExportConfig
import com.credilink.repository.PortfolioExportConfigRepository
import com.credilink.repository.PortfolioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class ExportConfigResponse(
    val reportType: String,
    val allFields: List<String>,
    val disabledFields: List<String>,
    val enabledFields: List<String>
)

data class UpdateExportConfigRequest(
    val disabledFields: List<String>
)

@Service
class ExportConfigService(
    private val configRepository: PortfolioExportConfigRepository,
    private val portfolioRepository: PortfolioRepository,
    private val reportService: ReportService
) {

    @Transactional(readOnly = true)
    fun getConfig(portfolioId: UUID, tenantId: UUID, reportType: String): ExportConfigResponse {
        val allFields = reportService.getAvailableFields(tenantId, reportType)
        val config = configRepository.findByPortfolioIdAndReportType(portfolioId, reportType)
        val disabled = config?.disabledFields ?: emptyList()
        val enabled = allFields.filter { it !in disabled }

        return ExportConfigResponse(
            reportType = reportType,
            allFields = allFields,
            disabledFields = disabled,
            enabledFields = enabled
        )
    }

    @Transactional(readOnly = true)
    fun getAllConfigs(portfolioId: UUID, tenantId: UUID): List<ExportConfigResponse> {
        val configs = configRepository.findByPortfolioId(portfolioId).associateBy { it.reportType }

        return ReportService.REPORT_FIELDS.keys.map { reportType ->
            val allFields = ReportService.REPORT_FIELDS[reportType] ?: emptyList()
            val config = configs[reportType]
            val disabled = config?.disabledFields ?: emptyList()
            val enabled = allFields.filter { it !in disabled }

            ExportConfigResponse(
                reportType = reportType,
                allFields = allFields,
                disabledFields = disabled,
                enabledFields = enabled
            )
        }
    }

    @Transactional
    fun updateConfig(portfolioId: UUID, tenantId: UUID, reportType: String, request: UpdateExportConfigRequest, userId: UUID): ExportConfigResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Portfolio not found")

        val allFields = reportService.getAvailableFields(tenantId, reportType)

        val config = configRepository.findByPortfolioIdAndReportType(portfolioId, reportType)
            ?: PortfolioExportConfig().apply {
                this.portfolio = portfolio
                this.reportType = reportType
            }

        config.disabledFields = request.disabledFields.filter { it in allFields }
        config.updatedAt = Instant.now()
        config.updatedBy = userId
        configRepository.save(config)

        val enabled = allFields.filter { it !in config.disabledFields.orEmpty() }
        return ExportConfigResponse(
            reportType = reportType,
            allFields = allFields,
            disabledFields = config.disabledFields ?: emptyList(),
            enabledFields = enabled
        )
    }

    /** Get fields available for export (respects admin config) */
    fun getExportableFields(portfolioId: UUID?, tenantId: UUID, reportType: String): List<String> {
        val allFields = reportService.getAvailableFields(tenantId, reportType)
        if (portfolioId == null) return allFields

        val config = configRepository.findByPortfolioIdAndReportType(portfolioId, reportType) ?: return allFields
        val disabled = config.disabledFields ?: return allFields
        return allFields.filter { it !in disabled }
    }
}
