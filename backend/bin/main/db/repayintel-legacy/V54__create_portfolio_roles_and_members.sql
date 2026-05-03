-- Portfolio roles: per-portfolio RBAC (replaces global OWNER/STAFF/LENDER)
CREATE TABLE portfolio_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    permissions JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

CREATE INDEX idx_portfolio_roles_portfolio ON portfolio_roles(portfolio_id);

-- Portfolio members: who can access which portfolio, with what role
CREATE TABLE portfolio_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    portfolio_role_id UUID NOT NULL REFERENCES portfolio_roles(id),
    invited_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, user_id)
);

CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);
CREATE INDEX idx_portfolio_members_portfolio ON portfolio_members(portfolio_id);
