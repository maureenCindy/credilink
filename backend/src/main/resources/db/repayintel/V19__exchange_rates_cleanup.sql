-- The exchange_rates table was originally created with base_currency / target_currency
-- but the JPA entity uses from_currency / to_currency. Drop the obsolete NOT NULL columns
-- (Hibernate already added the new ones at runtime).
-- Also enforce uniqueness per (tenant, pair, effective date).

ALTER TABLE exchange_rates DROP COLUMN IF EXISTS base_currency;
ALTER TABLE exchange_rates DROP COLUMN IF EXISTS target_currency;

CREATE UNIQUE INDEX IF NOT EXISTS uq_exchange_rate_pair_date
    ON exchange_rates(tenant_id, from_currency, to_currency, effective_date);
