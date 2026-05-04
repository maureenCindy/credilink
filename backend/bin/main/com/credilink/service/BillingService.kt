package com.credilink.service

import com.credilink.config.YocoProperties
import com.credilink.dto.request.CreateCheckoutRequest
import com.credilink.dto.response.BillingTransactionResponse
import com.credilink.dto.response.CheckoutResponse
import com.credilink.dto.response.SubscriptionPlanResponse
import com.credilink.entity.BillingTransaction
import com.credilink.entity.WebhookEventProcessed
import com.credilink.enums.AuditAction
import com.credilink.enums.BillingTransactionStatus
import com.credilink.enums.SubscriptionTier
import com.credilink.repository.BillingTransactionRepository
import com.credilink.repository.SubscriptionPlanRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.WebhookEventProcessedRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.springframework.dao.DataIntegrityViolationException
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.http.HttpEntity
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.client.RestTemplate
import java.math.BigDecimal
import java.util.UUID
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

@Service
class BillingService(
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val billingTransactionRepository: BillingTransactionRepository,
    private val tenantRepository: TenantRepository,
    private val webhookEventProcessedRepository: WebhookEventProcessedRepository,
    private val auditService: AuditService,
    private val yocoProperties: YocoProperties,
    private val objectMapper: ObjectMapper,
    private val restTemplate: RestTemplate,
    @Value("\${app.frontend-url}") private val frontendUrl: String
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        private const val WEBHOOK_PROVIDER_YOCO = "yoco"
    }

    @Transactional(readOnly = true)
    fun getPlans(): List<SubscriptionPlanResponse> {
        return subscriptionPlanRepository.findAll().map { plan ->
            SubscriptionPlanResponse(
                id = plan.id.toString(),
                tier = (plan.tier ?: throw IllegalStateException("Plan tier must not be null")).name,
                maxLenders = plan.maxLenders ?: throw IllegalStateException("Plan maxLenders must not be null"),
                maxLoans = plan.maxLoans ?: throw IllegalStateException("Plan maxLoans must not be null"),
                maxUsers = plan.maxUsers ?: throw IllegalStateException("Plan maxUsers must not be null"),
                maxPortfolios = plan.maxPortfolios,
                maxTaskRules = plan.maxTaskRules,
                maxReminderRules = plan.maxReminderRules,
                maxStorageMb = plan.maxStorageMb,
                auditRetentionDays = plan.auditRetentionDays,
                exportFormats = plan.exportFormats,
                features = plan.features,
                monthlyPrice = plan.monthlyPrice ?: throw IllegalStateException("Plan monthlyPrice must not be null")
            )
        }.sortedBy { tierOrder(it.tier) }
    }

    @Transactional
    fun createCheckout(tenantId: UUID, userId: UUID, request: CreateCheckoutRequest): CheckoutResponse {
        val tenant = tenantRepository.findById(tenantId).orElseThrow { IllegalStateException("Tenant not found") }
        val targetTier = SubscriptionTier.valueOf(request.targetTier)
        val currentTier = tenant.subscriptionTier

        // Validate upgrade (not downgrade or same)
        if (tierOrder(targetTier.name) <= tierOrder(currentTier.name)) {
            throw IllegalArgumentException("Cannot downgrade or stay on the same plan. Current: $currentTier, Target: $targetTier")
        }

        val plan = subscriptionPlanRepository.findByTier(targetTier)
            ?: throw IllegalStateException("No plan found for tier $targetTier")

        val currency = request.currency.uppercase()
        val amount = plan.monthlyPrice ?: throw IllegalStateException("Plan monthlyPrice must not be null")

        // Amount in cents for YOCO
        val amountInCents = amount.multiply(BigDecimal(100)).toLong()

        // Build YOCO checkout request
        val checkoutBody = mapOf(
            "amount" to amountInCents,
            "currency" to currency,
            "successUrl" to "$frontendUrl/settings?tab=Billing&checkout=success",
            "cancelUrl" to "$frontendUrl/settings?tab=Billing&cancelled=true",
            "failureUrl" to "$frontendUrl/settings?tab=Billing&failed=true",
            "metadata" to mapOf(
                "tenantId" to tenantId.toString(),
                "targetTier" to targetTier.name,
                "userId" to userId.toString()
            )
        )

        val headers = HttpHeaders().apply {
            contentType = MediaType.APPLICATION_JSON
            setBearerAuth(yocoProperties.secretKey)
        }

        val entity = HttpEntity(objectMapper.writeValueAsString(checkoutBody), headers)

        val response = try {
            restTemplate.postForEntity(
                "${yocoProperties.apiUrl}/checkouts",
                entity,
                Map::class.java
            )
        } catch (e: Exception) {
            log.error("Failed to create YOCO checkout: {}", e.message)
            throw IllegalStateException("Failed to create payment checkout. Please try again.")
        }

        val responseBody = response.body ?: throw IllegalStateException("Empty response from payment provider")
        val checkoutId = responseBody["id"]?.toString() ?: throw IllegalStateException("No checkout ID in response")
        val redirectUrl = responseBody["redirectUrl"]?.toString() ?: throw IllegalStateException("No redirect URL in response")

        // Create pending transaction
        val transaction = BillingTransaction().apply {
            this.tenantId = tenantId
            this.targetTier = targetTier
            this.amount = amount
            this.currency = currency
            this.checkoutId = checkoutId
            this.status = BillingTransactionStatus.PENDING
        }
        billingTransactionRepository.save(transaction)

        return CheckoutResponse(checkoutId = checkoutId, redirectUrl = redirectUrl)
    }

    @Transactional
    fun handleWebhook(payload: String, signature: String?) {
        // Verify HMAC-SHA256 signature — always required
        require(yocoProperties.webhookSecret.isNotBlank()) { "Webhook secret not configured" }
        if (signature.isNullOrBlank() || !verifySignature(payload, signature)) {
            log.warn("Invalid webhook signature")
            throw SecurityException("Invalid webhook signature")
        }

        val event = objectMapper.readValue(payload, Map::class.java)
        val type = event["type"]?.toString() ?: return
        val data = (event["payload"] ?: event["data"]) as? Map<*, *> ?: return

        // Idempotency: Yoco assigns a unique top-level `id` per event delivery. Record it
        // BEFORE running side effects so a redelivery (provider retry, network blip) is a
        // 200-OK no-op rather than a second tier promotion. Two concurrent deliveries hit
        // the unique index on (provider, event_id) — the loser catches the violation and
        // exits cleanly. If the eventId is missing (older payload shape) we fall through
        // to the legacy "transaction.status == COMPLETED" check below as a backstop.
        val eventId = event["id"]?.toString()
        if (!eventId.isNullOrBlank()) {
            if (webhookEventProcessedRepository.existsByProviderAndEventId(WEBHOOK_PROVIDER_YOCO, eventId)) {
                log.info("Yoco webhook event {} already processed — skipping", eventId)
                return
            }
            try {
                webhookEventProcessedRepository.saveAndFlush(WebhookEventProcessed().apply {
                    this.provider = WEBHOOK_PROVIDER_YOCO
                    this.eventId = eventId
                    this.eventType = type
                })
            } catch (e: DataIntegrityViolationException) {
                // Lost the race against a concurrent delivery — the other request will (or
                // already did) process the event. Return cleanly so Yoco gets a 200.
                log.info("Yoco webhook event {} processed concurrently — skipping", eventId)
                return
            }
        }

        if (type != "payment.succeeded" && type != "checkout.completed") {
            // Handle failure
            if (type == "payment.failed" || type == "checkout.failed") {
                val checkoutId = data["id"]?.toString() ?: (data["checkoutId"]?.toString() ?: return)
                val transaction = billingTransactionRepository.findByCheckoutId(checkoutId) ?: return
                if (transaction.status != BillingTransactionStatus.PENDING) return
                transaction.status = BillingTransactionStatus.FAILED
                billingTransactionRepository.save(transaction)
            }
            return
        }

        val checkoutId = data["id"]?.toString() ?: (data["checkoutId"]?.toString() ?: return)
        val paymentId = data["paymentId"]?.toString() ?: data["id"]?.toString()

        val transaction = billingTransactionRepository.findByCheckoutId(checkoutId)
        if (transaction == null) {
            log.warn("No transaction found for checkout: {}", checkoutId)
            return
        }

        // Idempotent: skip already completed
        if (transaction.status == BillingTransactionStatus.COMPLETED) {
            log.info("Transaction already completed for checkout: {}", checkoutId)
            return
        }

        transaction.status = BillingTransactionStatus.COMPLETED
        transaction.providerReference = paymentId
        billingTransactionRepository.save(transaction)

        // Upgrade tenant tier
        val txTenantId = transaction.tenantId ?: run {
            log.warn("Transaction {} has no tenantId, skipping tier upgrade", checkoutId)
            return
        }
        val txTargetTier = transaction.targetTier ?: run {
            log.warn("Transaction {} has no targetTier, skipping tier upgrade", checkoutId)
            return
        }
        val tenant = tenantRepository.findById(txTenantId).orElse(null)
        if (tenant != null) {
            val oldTier = tenant.subscriptionTier
            tenant.subscriptionTier = txTargetTier
            tenantRepository.save(tenant)

            auditService.log(
                tenantId = tenant.id!!,
                userId = tenant.ownerUserId ?: tenant.id ?: throw IllegalStateException("Tenant ID must not be null"),
                action = AuditAction.TIER_UPGRADE,
                entityType = "TENANT",
                entityId = tenant.id,
                description = "Subscription upgraded from $oldTier to $txTargetTier",
                beforeState = oldTier.name,
                afterState = txTargetTier.name
            )

            log.info("Tenant {} upgraded from {} to {}", tenant.id, oldTier, txTargetTier)
        }
    }

    @Transactional(readOnly = true)
    fun getTransactions(tenantId: UUID, pageable: Pageable): Page<BillingTransactionResponse> {
        return billingTransactionRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable)
            .map { tx ->
                BillingTransactionResponse(
                    id = tx.id.toString(),
                    targetTier = (tx.targetTier ?: throw IllegalStateException("Transaction targetTier must not be null")).name,
                    amount = tx.amount ?: throw IllegalStateException("Transaction amount must not be null"),
                    currency = tx.currency ?: throw IllegalStateException("Transaction currency must not be null"),
                    status = tx.status.name,
                    createdAt = tx.createdAt ?: throw IllegalStateException("Transaction createdAt must not be null")
                )
            }
    }

    private fun verifySignature(payload: String, signature: String): Boolean {
        return try {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(yocoProperties.webhookSecret.toByteArray(), "HmacSHA256"))
            val expected = mac.doFinal(payload.toByteArray()).joinToString("") { "%02x".format(it) }
            expected == signature
        } catch (e: Exception) {
            log.error("Signature verification failed: {}", e.message)
            false
        }
    }

    private fun tierOrder(tier: String): Int = when (tier) {
        "STARTER" -> 0
        "PRO" -> 1
        "MAX" -> 2
        else -> -1
    }

}
