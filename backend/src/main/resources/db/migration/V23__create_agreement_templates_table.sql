-- Agreement template storage for the builder
CREATE TABLE agreement_templates (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    tagline     TEXT DEFAULT '',
    jurisdiction TEXT DEFAULT '',
    clauses     JSONB NOT NULL DEFAULT '[]',
    page_config JSONB NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agreement_templates_tenant ON agreement_templates(tenant_id);

-- One template per tenant (for now)
CREATE UNIQUE INDEX uq_agreement_templates_tenant ON agreement_templates(tenant_id);
