package com.credilink.repository

import com.credilink.entity.PortfolioMember
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.util.UUID

interface PortfolioMemberRepository : JpaRepository<PortfolioMember, UUID> {
    fun findByUserId(userId: UUID): List<PortfolioMember>

    @Query("SELECT m FROM PortfolioMember m JOIN FETCH m.portfolioRole WHERE m.userId = :userId")
    fun findByUserIdWithRole(userId: UUID): List<PortfolioMember>

    @Query("SELECT m FROM PortfolioMember m JOIN FETCH m.portfolioRole WHERE m.portfolio.id = :portfolioId AND m.userId = :userId")
    fun findByPortfolioIdAndUserIdWithRole(portfolioId: UUID, userId: UUID): PortfolioMember?
    fun findByPortfolioId(portfolioId: UUID): List<PortfolioMember>
    fun findByPortfolioId(portfolioId: UUID, pageable: Pageable): Page<PortfolioMember>
    fun findByPortfolioIdAndUserId(portfolioId: UUID, userId: UUID): PortfolioMember?
    fun countByPortfolioId(portfolioId: UUID): Long
    fun existsByPortfolioIdAndUserId(portfolioId: UUID, userId: UUID): Boolean

    @Query(
        "SELECT m.userId FROM PortfolioMember m " +
        "WHERE m.portfolio.id = :portfolioId AND m.portfolioRole.name IN :roleNames AND m.status <> 'Pending'"
    )
    fun findUserIdsByPortfolioIdAndRoleNames(portfolioId: UUID, roleNames: List<String>): List<UUID>
}
