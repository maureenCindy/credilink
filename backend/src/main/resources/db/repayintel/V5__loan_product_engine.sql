-- Loan Product Engine: composable interest models, repayment models, and loan products

-- Interest model configuration (replaces enum-based approach)
CREATE TABLE IF NOT EXISTS interest_models (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    portfolio_id            UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name                    VARCHAR(100) NOT NULL,
    interest_method         VARCHAR(20) NOT NULL,
    compounding_frequency   VARCHAR(20),
    rate_type               VARCHAR(20) NOT NULL DEFAULT 'FIXED',
    is_system               BOOLEAN NOT NULL DEFAULT false,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

CREATE INDEX IF NOT EXISTS idx_interest_models_portfolio ON interest_models(portfolio_id);

-- Repayment model configuration
CREATE TABLE IF NOT EXISTS repayment_models (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    portfolio_id            UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name                    VARCHAR(100) NOT NULL,
    payment_frequency       VARCHAR(20) NOT NULL,
    principal_payment_type  VARCHAR(20) NOT NULL,
    interest_payment_timing VARCHAR(20) NOT NULL DEFAULT 'PERIODIC',
    grace_period_type       VARCHAR(20) NOT NULL DEFAULT 'NONE',
    grace_period_duration   INT NOT NULL DEFAULT 0,
    is_system               BOOLEAN NOT NULL DEFAULT false,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

CREATE INDEX IF NOT EXISTS idx_repayment_models_portfolio ON repayment_models(portfolio_id);

-- Loan product (composes interest model + repayment model)
CREATE TABLE IF NOT EXISTS loan_products (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    portfolio_id        UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name                VARCHAR(100) NOT NULL,
    description         TEXT,
    interest_model_id   UUID REFERENCES interest_models(id) ON DELETE RESTRICT,
    repayment_model_id  UUID REFERENCES repayment_models(id) ON DELETE RESTRICT,
    default_rate        NUMERIC(12,6),
    default_tenor       INT,
    min_principal       NUMERIC(18,2),
    max_principal       NUMERIC(18,2),
    currency            VARCHAR(3),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

CREATE INDEX IF NOT EXISTS idx_loan_products_portfolio ON loan_products(portfolio_id);

-- Extend loans table with product references
ALTER TABLE loans ADD COLUMN IF NOT EXISTS loan_product_id UUID REFERENCES loan_products(id);
ALTER TABLE loans ADD COLUMN IF NOT EXISTS interest_model_snapshot JSONB;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS repayment_model_snapshot JSONB;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS payment_frequency VARCHAR(20);
ALTER TABLE loans ADD COLUMN IF NOT EXISTS rate_frequency VARCHAR(5) DEFAULT 'PA';

-- Extend repayment schedules with principal/interest split
ALTER TABLE repayment_schedules ADD COLUMN IF NOT EXISTS principal_due NUMERIC(18,2);
ALTER TABLE repayment_schedules ADD COLUMN IF NOT EXISTS interest_due NUMERIC(18,2);
