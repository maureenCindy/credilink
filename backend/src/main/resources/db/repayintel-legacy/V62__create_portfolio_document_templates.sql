CREATE TABLE portfolio_document_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    document_type VARCHAR(50) NOT NULL,       -- LOAN_AGREEMENT, REPAYMENT_RECEIPT, LENDER_STATEMENT, LENDER_ONBOARDING_FORM
    handling_mode VARCHAR(20) NOT NULL DEFAULT 'DISABLED',  -- PLATFORM, EXTERNAL, DISABLED
    template_file_name VARCHAR(255),
    template_file_path VARCHAR(500),
    template_uploaded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, document_type)
);

CREATE INDEX idx_doc_templates_portfolio ON portfolio_document_templates(portfolio_id);
