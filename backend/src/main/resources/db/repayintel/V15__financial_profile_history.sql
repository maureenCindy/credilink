-- Track historical changes to financial profile and portfolio budget allocation
-- Used for point-in-time affordability calculations in reports

CREATE TABLE IF NOT EXISTS financial_profile_history (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL REFERENCES users(id),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    income_currency         VARCHAR(3),
    monthly_income          NUMERIC(18,2),
    monthly_expenses        NUMERIC(18,2),
    safe_installment_ratio  NUMERIC(5,4),
    effective_from          TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_fph_user_date ON financial_profile_history(user_id, effective_from DESC);

CREATE TABLE IF NOT EXISTS portfolio_budget_history (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id                UUID NOT NULL REFERENCES portfolios(id),
    tenant_id                   UUID NOT NULL REFERENCES tenants(id),
    income_allocation_ratio     NUMERIC(5,4),
    expense_allocation_ratio    NUMERIC(5,4),
    benchmark_rate              NUMERIC(12,6),
    effective_from              TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pbh_portfolio_date ON portfolio_budget_history(portfolio_id, effective_from DESC);
