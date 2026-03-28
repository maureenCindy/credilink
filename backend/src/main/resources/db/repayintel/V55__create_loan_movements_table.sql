-- Audit trail for loans transferred between portfolios
CREATE TABLE loan_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES loans(id),
    from_portfolio_id UUID NOT NULL REFERENCES portfolios(id),
    to_portfolio_id UUID NOT NULL REFERENCES portfolios(id),
    moved_by UUID NOT NULL REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_loan_movements_loan ON loan_movements(loan_id);
