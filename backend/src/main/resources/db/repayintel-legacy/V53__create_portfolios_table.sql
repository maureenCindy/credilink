CREATE TABLE portfolios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_id UUID NOT NULL REFERENCES users(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    portfolio_type VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    is_sample BOOLEAN NOT NULL DEFAULT false,
    brand_color VARCHAR(20),
    logo_url VARCHAR(500),
    agreement_mode VARCHAR(20) DEFAULT 'NONE',
    agreement_template_path VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_portfolios_tenant ON portfolios(tenant_id);
CREATE INDEX idx_portfolios_owner ON portfolios(owner_id);
