package com.credilink.enums

/**
 * How a subscription's recipient row resolves to a concrete user at fire time.
 *
 * - USER / ROLE: static — subscriber_id is a real user/role UUID.
 * - PORTFOLIO_OWNER / LOAN_CREATOR / LOAN_ASSIGNEE / TASK_ASSIGNEE: dynamic — subscriber_id
 *   is null and the dispatcher resolves the recipient from event context. Modeled as enum
 *   variants (not magic role names) so the schema is self-describing and orphan-cascade isn't
 *   a concern: there's no role to dangle.
 */
enum class NotificationSubscriberType {
    USER,
    ROLE,
    PORTFOLIO_OWNER,
    LOAN_CREATOR,
    LOAN_ASSIGNEE,
    TASK_ASSIGNEE
}
