-- V37: allow notification_subscription_recipients.subscriber_id to be NULL.
--
-- Adds dynamic subscriber types (PORTFOLIO_OWNER, LOAN_CREATOR, LOAN_ASSIGNEE, TASK_ASSIGNEE)
-- where the actual user is resolved from event context at fire time, not pinned to a UUID.
-- The unique constraint on (subscription_id, subscriber_type, subscriber_id) still works
-- because Postgres treats NULLs as distinct in unique indexes — meaning multiple dynamic
-- recipients of different types coexist on one subscription, and a duplicate dynamic recipient
-- on the same subscription is naturally prevented by the validation in the service layer.

ALTER TABLE notification_subscription_recipients
    ALTER COLUMN subscriber_id DROP NOT NULL;

-- Replace the unique constraint with one that includes a coalesce on subscriber_id so two
-- rows with the same (subscription_id, subscriber_type=PORTFOLIO_OWNER, NULL) can't both exist.
ALTER TABLE notification_subscription_recipients
    DROP CONSTRAINT IF EXISTS uk_notification_subscription_recipient;

CREATE UNIQUE INDEX uk_notification_subscription_recipient
    ON notification_subscription_recipients (
        subscription_id,
        subscriber_type,
        COALESCE(subscriber_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );
