package com.credilink.iam

import com.credilink.repository.PortfolioMemberRepository
import jakarta.annotation.PostConstruct
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Component
class PortfolioRoleResolverImpl(
    private val portfolioMemberRepository: PortfolioMemberRepository
) : PortfolioRoleResolver {

    @PostConstruct
    fun init() {
        AuthContext.setResolver(this)
    }

    @Transactional(readOnly = true)
    override fun resolve(userId: UUID, portfolioId: UUID?): String? {
        return try {
            if (portfolioId != null) {
                portfolioMemberRepository.findByPortfolioIdAndUserIdWithRole(portfolioId, userId)
                    ?.portfolioRole?.name
            } else {
                portfolioMemberRepository.findByUserIdWithRole(userId)
                    .firstOrNull()?.portfolioRole?.name
            }
        } catch (_: Exception) {
            null // Fallback to IAM role
        }
    }
}
