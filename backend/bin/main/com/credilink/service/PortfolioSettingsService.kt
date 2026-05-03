package com.credilink.service

import com.credilink.entity.PortfolioRole
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.PortfolioRoleRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class PortfolioSettingsService(
    private val portfolioRepository: PortfolioRepository,
    private val portfolioRoleRepository: PortfolioRoleRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun updateBranding(portfolioId: UUID, tenantId: UUID, brandColor: String?, logoUrl: String?) {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        brandColor?.let { portfolio.brandColor = it }
        logoUrl?.let { portfolio.logoUrl = it }
        portfolioRepository.save(portfolio)
        log.info("Updated branding for portfolio {}", portfolioId)
    }

    @Transactional
    fun updateAgreement(portfolioId: UUID, tenantId: UUID, agreementMode: String, templatePath: String?) {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        portfolio.agreementMode = agreementMode
        portfolio.agreementTemplatePath = templatePath
        portfolioRepository.save(portfolio)
        log.info("Updated agreement config for portfolio {}", portfolioId)
    }

    @Transactional
    fun createCustomRole(
        portfolioId: UUID,
        name: String,
        description: String?,
        permissions: Map<String, Any>
    ): PortfolioRole {
        val existing = portfolioRoleRepository.findByPortfolioIdAndName(portfolioId, name)
        if (existing != null) throw IllegalStateException("Role '$name' already exists in this portfolio")

        val portfolio = portfolioRepository.findById(portfolioId).orElseThrow()
        val role = PortfolioRole().apply {
            this.portfolio = portfolio
            this.name = name
            this.description = description
            this.isSystem = false
            this.permissions = permissions
        }
        return portfolioRoleRepository.save(role)
    }

    @Transactional(readOnly = true)
    fun getRoles(portfolioId: UUID): List<PortfolioRole> {
        return portfolioRoleRepository.findByPortfolioId(portfolioId)
    }

    @Transactional
    fun deleteCustomRole(portfolioId: UUID, roleId: UUID) {
        val role = portfolioRoleRepository.findById(roleId).orElseThrow()
        if (role.portfolio?.id != portfolioId) throw ResourceNotFoundException("Role not found in this portfolio")
        if (role.isSystem) throw IllegalStateException("Cannot delete system role '${role.name}'")
        portfolioRoleRepository.delete(role)
    }
}
