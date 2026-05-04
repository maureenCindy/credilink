-- V44: Webhook idempotency ledger
--
-- Records every external webhook event we've processed so a redelivery (network blip,
-- provider retry policy, etc.) can't double-trigger side effects like a tenant tier
-- promotion. The provider's own event ID is the natural idempotency key — we accept
-- the FIRST insertion for a given (provider, event_id), and any subsequent webhook
-- carrying the same id is a no-op (the controller still returns 200 so the provider
-- stops retrying).
--
-- Scope: cross-tenant by design. The webhook arrives before we know which tenant it
-- targets (we discover that by looking up the checkoutId), and the table is small.
--
-- Retention: bounded growth — practical volume is on the order of dozens-to-hundreds
-- per day per provider. A periodic cleanup job (e.g. drop rows older than 90 days)
-- can be added later if needed; for now we keep all rows for audit.

CREATE TABLE webhook_events_processed (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider VARCHAR(50) NOT NULL,
    event_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(100),
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_webhook_events_provider_event_id UNIQUE (provider, event_id)
);

CREATE INDEX idx_webhook_events_processed_at ON webhook_events_processed(processed_at);
