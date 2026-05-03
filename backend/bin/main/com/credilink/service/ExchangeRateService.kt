package com.credilink.service

import com.credilink.dto.request.CreateExchangeRateRequest
import com.credilink.dto.request.UpdateExchangeRateRequest
import com.credilink.dto.response.CurrencyLimitResponse
import com.credilink.dto.response.ExchangeRateResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.entity.ExchangeRate
import com.credilink.enums.AuditAction
import com.credilink.enums.SubscriptionTier
import com.credilink.exception.PlanLimitExceededException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.ExchangeRateRepository
import com.credilink.repository.SubscriptionPlanRepository
import com.credilink.repository.TenantRepository
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.util.UUID

@Service
class ExchangeRateService(
    private val exchangeRateRepository: ExchangeRateRepository,
    private val tenantRepository: TenantRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val auditService: AuditService
) {

    @Transactional(readOnly = true)
    fun getRates(tenantId: UUID, pageable: Pageable): Pair<List<ExchangeRateResponse>, PaginationInfo> {
        val page = exchangeRateRepository.findByTenantIdOrderByEffectiveDateDesc(tenantId, pageable)
        return Pair(
            page.content.map { it.toResponse() },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    @Transactional(readOnly = true)
    fun getLatestRate(tenantId: UUID, from: String, to: String): ExchangeRateResponse {
        if (from == to) {
            return ExchangeRateResponse(
                id = "", fromCurrency = from, toCurrency = to,
                rate = "1.000000", source = "identity", effectiveDate = LocalDate.now().toString(),
                createdAt = ""
            )
        }
        val rate = exchangeRateRepository.findTopByFromCurrencyAndToCurrencyAndTenantIdOrderByEffectiveDateDesc(
            from, to, tenantId
        ) ?: throw ResourceNotFoundException("Exchange rate not found for $from/$to")
        return rate.toResponse()
    }

    @Transactional(readOnly = true)
    fun convert(tenantId: UUID, from: String, to: String, amount: BigDecimal): BigDecimal {
        if (from == to) return amount
        val rate = exchangeRateRepository.findTopByFromCurrencyAndToCurrencyAndTenantIdOrderByEffectiveDateDesc(
            from, to, tenantId
        ) ?: throw ResourceNotFoundException("Exchange rate not found for $from/$to")
        return amount.multiply(rate.rate).setScale(2, RoundingMode.HALF_UP)
    }

    @Transactional
    fun createRate(tenantId: UUID, request: CreateExchangeRateRequest, userId: UUID): ExchangeRateResponse {
        val from = request.fromCurrency.uppercase()
        val to = request.toCurrency.uppercase()
        if (from == to) throw com.credilink.exception.BadRequestException("From and to currencies must differ")
        val effectiveDate = LocalDate.parse(request.effectiveDate)

        // Upsert — if a rate already exists for this pair on the same effective date, update it.
        val existing = exchangeRateRepository.findByTenantIdAndFromCurrencyAndToCurrencyAndEffectiveDate(
            tenantId, from, to, effectiveDate
        )
        val (saved, wasUpdate) = if (existing != null) {
            existing.rate = request.rate
            existing.source = request.source ?: existing.source
            exchangeRateRepository.save(existing) to true
        } else {
            val rate = ExchangeRate().apply {
                this.tenantId = tenantId
                fromCurrency = from
                toCurrency = to
                this.rate = request.rate
                source = request.source
                this.effectiveDate = effectiveDate
                createdBy = userId
            }
            exchangeRateRepository.save(rate) to false
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = if (wasUpdate) AuditAction.UPDATE else AuditAction.CREATE,
            entityType = "ExchangeRate",
            entityId = saved.id,
            description = "${if (wasUpdate) "Updated" else "Created"} exchange rate: ${saved.fromCurrency}/${saved.toCurrency} = ${saved.rate}"
        )

        return saved.toResponse()
    }

    @Transactional
    fun updateRate(id: UUID, tenantId: UUID, request: UpdateExchangeRateRequest, userId: UUID): ExchangeRateResponse {
        val rate = exchangeRateRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Exchange rate not found")
        rate.rate = request.rate
        request.source?.let { rate.source = it }
        val saved = exchangeRateRepository.save(rate)

        auditService.log(
            tenantId = tenantId, userId = userId, action = AuditAction.UPDATE,
            entityType = "ExchangeRate", entityId = saved.id,
            description = "Updated exchange rate: ${saved.fromCurrency}/${saved.toCurrency} = ${saved.rate}"
        )
        return saved.toResponse()
    }

    @Transactional
    fun deleteRate(id: UUID, tenantId: UUID, userId: UUID) {
        val rate = exchangeRateRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Exchange rate not found")
        exchangeRateRepository.delete(rate)

        auditService.log(
            tenantId = tenantId, userId = userId, action = AuditAction.DELETE,
            entityType = "ExchangeRate", entityId = id,
            description = "Deleted exchange rate: ${rate.fromCurrency}/${rate.toCurrency} on ${rate.effectiveDate}"
        )
    }

    @Transactional(readOnly = true)
    fun getCurrencyLimits(tenantId: UUID): CurrencyLimitResponse {
        val maxCurrencies = getMaxCurrencies(tenantId)
        val currentCurrencies = exchangeRateRepository.findDistinctCurrenciesByTenantId(tenantId)
        return CurrencyLimitResponse(
            maxCurrencies = maxCurrencies,
            currentCurrencies = currentCurrencies,
            canAddMore = maxCurrencies == Int.MAX_VALUE || currentCurrencies.size < maxCurrencies
        )
    }

    private fun getMaxCurrencies(tenantId: UUID): Int {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: return 1
        val features = plan.features
        return when {
            "multi_currency_unlimited" in features -> Int.MAX_VALUE
            "multi_currency_3" in features -> 3
            else -> 1
        }
    }
}
