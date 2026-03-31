package com.credilink.service

import com.credilink.entity.PortfolioLifecycleStage
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioLifecycleStageRepository
import com.credilink.repository.PortfolioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class LifecycleStageResponse(
    val id: String,
    val stage: String,
    val label: String,
    val description: String,
    val isEnabled: Boolean,
    val isRequired: Boolean,
    val displayOrder: Int
)

data class UpdateStageRequest(
    val isEnabled: Boolean? = null,
    val description: String? = null
)

/**
 * Platform-defined loan lifecycle stages.
 *
 * Each stage has a fixed position in the lifecycle flow.
 * Required stages (Active, Matured) cannot be disabled.
 * Disabled stages are hidden from dropdowns, filters, and status transitions.
 */
@Service
class LifecycleStageService(
    private val stageRepository: PortfolioLifecycleStageRepository,
    private val portfolioRepository: PortfolioRepository
) {

    companion object {
        /** Platform-defined stages in lifecycle order */
        val STAGE_DEFINITIONS = listOf(
            StageDef("DRAFT", "Draft", "Loan is being set up, not yet active.", required = false, defaultEnabled = true, order = 1),
            StageDef("PENDING_APPROVAL", "Pending Approval", "Awaiting sign-off before disbursement.", required = false, defaultEnabled = false, order = 2),
            StageDef("AWAITING_AGREEMENT", "Awaiting Agreement", "Loan agreement needs to be signed before activation.", required = false, defaultEnabled = true, order = 3),
            StageDef("ACTIVE", "Active", "Loan is live — repayments are being collected.", required = true, defaultEnabled = true, order = 4),
            StageDef("RESTRUCTURED", "Restructured", "Loan terms have been renegotiated with the lender.", required = false, defaultEnabled = false, order = 5),
            StageDef("DEFAULTED", "Defaulted", "Lender has failed to meet repayment obligations.", required = false, defaultEnabled = true, order = 6),
            StageDef("WRITTEN_OFF", "Written Off", "Loan has been deemed unrecoverable and removed from active tracking.", required = false, defaultEnabled = false, order = 7),
            StageDef("MATURED", "Matured", "All repayments completed — loan term has ended.", required = true, defaultEnabled = true, order = 8),
            StageDef("CLOSED", "Closed", "Loan is finalised and archived. No further actions.", required = false, defaultEnabled = true, order = 9),
        )
    }

    data class StageDef(
        val stage: String,
        val label: String,
        val defaultDescription: String,
        val required: Boolean,
        val defaultEnabled: Boolean,
        val order: Int
    )

    @Transactional(readOnly = true)
    fun getStages(portfolioId: UUID, tenantId: UUID): List<LifecycleStageResponse> {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val existing = stageRepository.findByPortfolioIdOrderByDisplayOrderAsc(portfolioId)
            .associateBy { it.stage }

        return STAGE_DEFINITIONS.map { def ->
            val saved = existing[def.stage]
            LifecycleStageResponse(
                id = saved?.id?.toString() ?: "",
                stage = def.stage,
                label = def.label,
                description = saved?.description ?: def.defaultDescription,
                isEnabled = saved?.isEnabled ?: def.defaultEnabled,
                isRequired = def.required,
                displayOrder = def.order
            )
        }
    }

    @Transactional
    fun updateStage(portfolioId: UUID, stage: String, tenantId: UUID, request: UpdateStageRequest): LifecycleStageResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        val def = STAGE_DEFINITIONS.find { it.stage == stage }
            ?: throw IllegalArgumentException("Unknown stage: $stage")

        if (def.required && request.isEnabled == false) {
            throw IllegalStateException("Cannot disable required stage: ${def.label}")
        }

        val entity = stageRepository.findByPortfolioIdAndStage(portfolioId, stage)
            ?: PortfolioLifecycleStage().apply {
                this.portfolio = portfolio
                this.stage = stage
                this.displayOrder = def.order
                this.isRequired = def.required
                this.description = def.defaultDescription
                this.isEnabled = def.defaultEnabled
            }

        request.isEnabled?.let { entity.isEnabled = it }
        request.description?.let { entity.description = it.trim() }
        entity.updatedAt = Instant.now()

        val saved = stageRepository.save(entity)

        return LifecycleStageResponse(
            id = saved.id.toString(),
            stage = saved.stage,
            label = def.label,
            description = saved.description ?: def.defaultDescription,
            isEnabled = saved.isEnabled,
            isRequired = def.required,
            displayOrder = def.order
        )
    }

    /**
     * Check if a lifecycle stage is enabled for a portfolio.
     * Returns true if no stage record exists (falls back to the default).
     */
    fun isStageEnabled(portfolioId: UUID, stage: String): Boolean {
        val saved = stageRepository.findByPortfolioIdAndStage(portfolioId, stage)
        if (saved != null) return saved.isEnabled
        val def = STAGE_DEFINITIONS.find { it.stage == stage } ?: return false
        return def.defaultEnabled
    }

    /**
     * Get the next enabled stage after the given stage for a portfolio.
     * Skips disabled stages. Returns null if no next stage exists.
     */
    fun nextEnabledStage(portfolioId: UUID, afterStage: String): String? {
        val currentOrder = STAGE_DEFINITIONS.find { it.stage == afterStage }?.order ?: return null
        return STAGE_DEFINITIONS
            .filter { it.order > currentOrder }
            .sortedBy { it.order }
            .firstOrNull { isStageEnabled(portfolioId, it.stage) }
            ?.stage
    }

    /**
     * Seeds default lifecycle stages for a new portfolio.
     */
    fun seedDefaults(portfolio: com.credilink.entity.Portfolio) {
        val stages = STAGE_DEFINITIONS.map { def ->
            PortfolioLifecycleStage().apply {
                this.portfolio = portfolio
                this.stage = def.stage
                this.description = def.defaultDescription
                this.isEnabled = def.defaultEnabled
                this.isRequired = def.required
                this.displayOrder = def.order
            }
        }
        stageRepository.saveAll(stages)
    }
}
