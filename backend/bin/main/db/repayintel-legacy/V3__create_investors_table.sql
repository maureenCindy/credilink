CREATE TABLE investors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    investor_code VARCHAR(20) NOT NULL,
    surname VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    national_id VARCHAR(50),
    nationality VARCHAR(50),
    date_of_birth DATE,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    physical_address TEXT,
    preferred_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    preferred_channel VARCHAR(10) NOT NULL DEFAULT 'EMAIL',
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(500),
    bank_branch_code VARCHAR(20),
    tax_id VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_investors_tenant_code UNIQUE (tenant_id, investor_code)
);

CREATE INDEX idx_investors_tenant_id ON investors(tenant_id);

CREATE TABLE next_of_kin (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    investor_id UUID NOT NULL REFERENCES investors(id) ON DELETE CASCADE,
    full_name VARCHAR(200) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    physical_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_next_of_kin_investor ON next_of_kin(investor_id);

CREATE TABLE kyc_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    investor_id UUID NOT NULL REFERENCES investors(id) ON DELETE CASCADE,
    document_type VARCHAR(30) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT,
    mime_type VARCHAR(50),
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    uploaded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kyc_documents_investor ON kyc_documents(investor_id);

-- Now add FK from users.investor_id to investors.id
ALTER TABLE users ADD CONSTRAINT fk_users_investor FOREIGN KEY (investor_id) REFERENCES investors(id);
