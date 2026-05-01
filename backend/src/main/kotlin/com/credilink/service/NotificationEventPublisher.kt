package com.credilink.service

import com.credilink.enums.NotificationEventType
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class NotificationEventPublisher(
    private val dispatchService: NotificationDispatchService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Context fields (loanCreatedBy, loanAssignedTo, taskAssignedTo) are optional but should
     * be supplied whenever the calling code knows them — the dispatcher uses them to resolve
     * dynamic recipients (LOAN_CREATOR, LOAN_ASSIGNEE, TASK_ASSIGNEE). Subscriptions referencing
     * a missing context silently contribute nothing for that event.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun publish(
        tenantId: UUID,
        portfolioId: UUID?,
        eventType: NotificationEventType,
        title: String,
        message: String,
        referenceType: String? = null,
        referenceId: UUID? = null,
        offsetDays: Int? = null,
        loanCreatedBy: UUID? = null,
        loanAssignedTo: UUID? = null,
        taskAssignedTo: UUID? = null,
    ): Int {
        if (portfolioId == null) return 0
        return try {
            dispatchService.dispatch(
                NotificationEvent(
                    tenantId = tenantId,
                    portfolioId = portfolioId,
                    eventType = eventType,
                    title = title,
                    message = message,
                    referenceType = referenceType,
                    referenceId = referenceId,
                    offsetDays = offsetDays,
                    loanCreatedBy = loanCreatedBy,
                    loanAssignedTo = loanAssignedTo,
                    taskAssignedTo = taskAssignedTo,
                )
            )
        } catch (e: Exception) {
            log.warn("Failed to publish notification event {} for portfolio {}: {}", eventType, portfolioId, e.message)
            0
        }
    }
}
