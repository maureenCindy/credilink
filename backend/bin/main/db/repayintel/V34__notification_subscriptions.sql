CREATE TABLE notification_subscriptions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID NOT NULL REFERENCES tenants(id),
    portfolio_id  UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name          VARCHAR(120) NOT NULL,
    event_type    VARCHAR(50) NOT NULL,
    conditions    JSONB,
    is_active     BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_notification_subscription_name UNIQUE (portfolio_id, name)
);

CREATE TABLE notification_subscription_channels (
    subscription_id UUID NOT NULL REFERENCES notification_subscriptions(id) ON DELETE CASCADE,
    channel         VARCHAR(20) NOT NULL,
    PRIMARY KEY (subscription_id, channel)
);

CREATE TABLE notification_subscription_recipients (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES notification_subscriptions(id) ON DELETE CASCADE,
    subscriber_type VARCHAR(20) NOT NULL,
    subscriber_id   UUID NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_notification_subscription_recipient UNIQUE (subscription_id, subscriber_type, subscriber_id)
);

CREATE INDEX idx_notification_subscriptions_portfolio
    ON notification_subscriptions(portfolio_id, event_type, is_active);

CREATE INDEX idx_notification_subscriptions_tenant
    ON notification_subscriptions(tenant_id);

CREATE INDEX idx_notification_subscription_recipients_subscription
    ON notification_subscription_recipients(subscription_id);
