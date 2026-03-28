package com.credilink.repository

import com.credilink.entity.PortfolioMember
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioMemberRepository : JpaRepository<PortfolioMember, UUID> {
    fun findByUserId(userId: UUID): List<PortfolioMember>
    fun findByPortfolioId(portfolioId: UUID): List<PortfolioMember>
    fun findByPortfolioId(portfolioId: UUID, pageable: Pageable): Page<PortfolioMember>
    fun findByPortfolioIdAndUserId(portfolioId: UUID, userId: UUID): PortfolioMember?
    fun countByPortfolioId(portfolioId: UUID): Long
    fun existsByPortfolioIdAndUserId(portfolioId: UUID, userId: UUID): Boolean
}
