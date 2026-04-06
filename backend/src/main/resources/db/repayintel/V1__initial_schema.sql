-- ============================================================================
-- RepayIntel — Consolidated Schema
-- Two-layer identity: Global users + Portfolio-scoped data
-- Generated: 2026-04-01
-- ============================================================================

-- ── 1. IDENTITY & TENANCY ──────────────────────────────────────────────────

CREATE TABLE tenants (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                    VARCHAR(255) NOT NULL,
    slug                    VARCHAR(100) NOT NULL UNIQUE,
    subscription_tier       VARCHAR(20) NOT NULL DEFAULT 'STARTER',
    status                  VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    owner_user_id           UUID,
    preferred_currency      VARCHAR(3) NOT NULL DEFAULT 'USD',
    country                 VARCHAR(50),
    timezone                VARCHAR(50) NOT NULL DEFAULT 'Africa/Harare',
    fiscal_year_start_month INT NOT NULL DEFAULT 1,
    date_format             VARCHAR(50) NOT NULL DEFAULT 'DD/MM/YYYY',
    number_format           VARCHAR(50) NOT NULL DEFAULT '1,234.56',
    notification_channel    VARCHAR(50) DEFAULT 'email',
    task_reminder_days_before INT NOT NULL DEFAULT 3,
    brand_color             VARCHAR(7) DEFAULT '#18181b',
    logo_url                VARCHAR(500),
    tagline                 VARCHAR(255),
    phone                   VARCHAR(20),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email                   VARCHAR(255) NOT NULL UNIQUE,
    first_name              VARCHAR(100) NOT NULL,
    last_name               VARCHAR(100) NOT NULL,
    phone                   VARCHAR(20),
    tenant_id               UUID REFERENCES tenants(id),
    status                  VARCHAR(30) NOT NULL DEFAULT 'Active',
    is_active               BOOLEAN NOT NULL DEFAULT true,
    auth_provider           VARCHAR(50) NOT NULL DEFAULT 'otp',
    external_id             VARCHAR(255),
    google_id               VARCHAR(255) UNIQUE,
    invite_token            VARCHAR(255),
    invite_token_expires_at TIMESTAMPTZ,
    otp_code                VARCHAR(255),
    otp_expires_at          TIMESTAMPTZ,
    totp_secret             VARCHAR(255),
    is_2fa_enabled          BOOLEAN NOT NULL DEFAULT false,
    last_login_at           TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_tenant ON users(tenant_id);
CREATE INDEX idx_users_invite_token ON users(invite_token) WHERE invite_token IS NOT NULL;

ALTER TABLE tenants ADD CONSTRAINT fk_tenants_owner FOREIGN KEY (owner_user_id) REFERENCES users(id);

-- ── 2. PORTFOLIO LAYER ─────────────────────────────────────────────────────

CREATE TABLE portfolios (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    owner_id                UUID NOT NULL REFERENCES users(id),
    name                    VARCHAR(100) NOT NULL,
    description             TEXT,
    default_currency        VARCHAR(3) NOT NULL DEFAULT 'USD',
    portfolio_type          VARCHAR(100),
    status                  VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    is_sample               BOOLEAN NOT NULL DEFAULT false,
    notification_channels   VARCHAR(100) DEFAULT 'email',
    quiet_hours_start       VARCHAR(5) DEFAULT '22:00',
    quiet_hours_end         VARCHAR(5) DEFAULT '07:00',
    max_reminders_per_loan  INT NOT NULL DEFAULT 5,
    brand_color             VARCHAR(20),
    logo_url                VARCHAR(500),
    verdict_green_max_rate  NUMERIC(5,2) DEFAULT 6.00,
    verdict_green_max_tenor INT DEFAULT 12,
    verdict_amber_max_rate  NUMERIC(5,2) DEFAULT 10.00,
    verdict_amber_max_tenor INT DEFAULT 24,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, name)
);

CREATE TABLE portfolio_roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id    UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name            VARCHAR(50) NOT NULL,
    description     TEXT,
    is_system       BOOLEAN NOT NULL DEFAULT false,
    permissions     JSONB NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

CREATE TABLE portfolio_members (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id      UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    user_id           UUID NOT NULL REFERENCES users(id),
    portfolio_role_id UUID NOT NULL REFERENCES portfolio_roles(id),
    status            VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    invited_by        UUID REFERENCES users(id),
    accepted_at       TIMESTAMPTZ,
    suspended_at      TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, user_id)
);

CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);
CREATE INDEX idx_portfolio_members_portfolio ON portfolio_members(portfolio_id);

-- ── 3. CORE BUSINESS DATA ──────────────────────────────────────────────────

CREATE TABLE lenders (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id          UUID NOT NULL REFERENCES portfolios(id) ON DELETE RESTRICT,
    tenant_id             UUID NOT NULL REFERENCES tenants(id),
    lender_code           VARCHAR(20) NOT NULL,
    lender_type           VARCHAR(20) NOT NULL DEFAULT 'INDIVIDUAL',
    first_name            VARCHAR(100) NOT NULL,
    surname               VARCHAR(100) NOT NULL,
    email                 VARCHAR(255),
    phone                 VARCHAR(20),
    id_number             VARCHAR(50),
    address               TEXT,
    company_name          VARCHAR(255),
    status                VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    preferred_currency    VARCHAR(3) DEFAULT 'USD',
    notification_channel  VARCHAR(50) DEFAULT 'email',
    is_sample             BOOLEAN NOT NULL DEFAULT false,
    created_by            UUID REFERENCES users(id),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at            TIMESTAMPTZ
);

CREATE INDEX idx_lenders_portfolio ON lenders(portfolio_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lenders_status ON lenders(portfolio_id, status) WHERE deleted_at IS NULL;

CREATE TABLE lender_payment_methods (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lender_id       UUID NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
    method          VARCHAR(20) NOT NULL,
    label           VARCHAR(100) NOT NULL,
    account_name    VARCHAR(255),
    account_number  VARCHAR(255),
    bank_name       VARCHAR(255),
    branch_code     VARCHAR(50),
    mobile_provider VARCHAR(50),
    currency        VARCHAR(3) NOT NULL,
    is_default      BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE next_of_kin (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lender_id     UUID NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
    full_name     VARCHAR(255) NOT NULL,
    relationship  VARCHAR(100),
    phone         VARCHAR(20),
    email         VARCHAR(255),
    address       TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE loans (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id        UUID NOT NULL REFERENCES portfolios(id) ON DELETE RESTRICT,
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    loan_code           VARCHAR(20) NOT NULL,
    lender_id           UUID NOT NULL REFERENCES lenders(id) ON DELETE RESTRICT,
    interest_model      VARCHAR(30) NOT NULL,
    currency            VARCHAR(3) NOT NULL,
    proceeds            NUMERIC(18,2) NOT NULL,
    principal_amount    NUMERIC(18,2) NOT NULL,
    interest_rate       NUMERIC(8,6) NOT NULL,
    effective_rate      NUMERIC(8,6),
    disbursement_date   DATE,          -- Set during loan activation
    maturity_date       DATE,          -- Set during loan activation
    repayment_periods   INT NOT NULL,
    tenor_months        NUMERIC(6,2),
    tenor_days          INT,
    total_interest      NUMERIC(18,2),
    maturity_amount     NUMERIC(18,2),
    monthly_repayment   NUMERIC(18,2),
    status              VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    document_state      VARCHAR(30) DEFAULT 'NOT_REQUIRED',
    notes               TEXT,
    assigned_to         UUID REFERENCES users(id),
    assigned_role       VARCHAR(50),
    created_by          UUID REFERENCES users(id),
    is_sample           BOOLEAN NOT NULL DEFAULT false,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_loans_portfolio ON loans(portfolio_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_loans_status ON loans(portfolio_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_loans_lender ON loans(lender_id) WHERE deleted_at IS NULL;

CREATE TABLE loan_status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id     UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    from_status VARCHAR(20),
    to_status   VARCHAR(20) NOT NULL,
    changed_by  UUID REFERENCES users(id),
    reason      TEXT,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_loan_status_history ON loan_status_history(loan_id, changed_at DESC);

CREATE TABLE repayment_schedules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id         UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    period_number   INT NOT NULL,
    due_date        DATE NOT NULL,
    expected_amount NUMERIC(18,2) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_repayments_loan ON repayment_schedules(loan_id);
CREATE INDEX idx_repayments_due_status ON repayment_schedules(due_date, status);

CREATE TABLE payments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    portfolio_id            UUID NOT NULL REFERENCES portfolios(id),
    loan_id                 UUID NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
    repayment_schedule_id   UUID REFERENCES repayment_schedules(id),
    amount                  NUMERIC(18,2) NOT NULL,
    currency                VARCHAR(3) NOT NULL,
    payment_method          VARCHAR(20),
    payment_reference       VARCHAR(100),
    payment_date            DATE NOT NULL,
    proof_of_payment_path   VARCHAR(500),
    status                  VARCHAR(20) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    approved_by             UUID REFERENCES users(id),
    approved_at             TIMESTAMPTZ,
    rejection_reason        TEXT,
    recorded_by             UUID NOT NULL REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_tenant ON payments(tenant_id);
CREATE INDEX idx_payments_portfolio ON payments(portfolio_id);
CREATE INDEX idx_payments_loan ON payments(loan_id);
CREATE INDEX idx_payments_schedule ON payments(repayment_schedule_id);

-- ── 4. TASKS ───────────────────────────────────────────────────────────────

CREATE TABLE task_automation_rules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id        UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    trigger_type        VARCHAR(50) NOT NULL,
    days_offset         INT NOT NULL DEFAULT 0,
    cron_day_of_month   INT,
    loan_status_trigger VARCHAR(30),
    task_title          VARCHAR(255) NOT NULL,
    task_description    TEXT,
    assignee_role       VARCHAR(50) NOT NULL DEFAULT 'Loan Officer',
    priority            VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    category            VARCHAR(30) NOT NULL DEFAULT 'custom',
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_task_auto_rules_portfolio ON task_automation_rules(portfolio_id);

CREATE TABLE tasks (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id          UUID REFERENCES portfolios(id),
    tenant_id             UUID NOT NULL REFERENCES tenants(id),
    title                 VARCHAR(255) NOT NULL,
    description           TEXT,
    category              VARCHAR(20),
    priority              VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status                VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    assigned_to           UUID REFERENCES users(id),
    assigned_by           UUID REFERENCES users(id),
    assigned_role         VARCHAR(50),       -- Role-based assignment (e.g. 'FINANCE')
    loan_id               UUID REFERENCES loans(id),
    due_date              DATE,
    parent_task_id        UUID REFERENCES tasks(id),
    completed_by          UUID REFERENCES users(id),
    completed_at          TIMESTAMPTZ,
    automation_rule_id    UUID REFERENCES task_automation_rules(id),
    automation_rule_name  VARCHAR(255),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tasks_portfolio ON tasks(portfolio_id);
CREATE INDEX idx_tasks_status ON tasks(portfolio_id, status);
CREATE INDEX idx_tasks_assigned ON tasks(assigned_to);
CREATE INDEX idx_tasks_assigned_role ON tasks(assigned_role, tenant_id, status);

CREATE TABLE task_comments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    author_id   UUID NOT NULL REFERENCES users(id),
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE task_attachments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    file_name   VARCHAR(255) NOT NULL,
    file_path   VARCHAR(500) NOT NULL,
    file_size   BIGINT,
    mime_type   VARCHAR(100),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE task_reminders (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id      UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    tenant_id    UUID NOT NULL REFERENCES tenants(id),
    user_id      UUID NOT NULL REFERENCES users(id),
    scheduled_at TIMESTAMPTZ NOT NULL,
    sent_at      TIMESTAMPTZ,
    channel      VARCHAR(20) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE task_status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    from_status VARCHAR(20),
    to_status   VARCHAR(20) NOT NULL,
    changed_by  UUID REFERENCES users(id),
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 5. DOCUMENTS ───────────────────────────────────────────────────────────

CREATE TABLE kyc_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lender_id       UUID NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    document_type   VARCHAR(50) NOT NULL,
    file_name       VARCHAR(255) NOT NULL,
    file_path       VARCHAR(500) NOT NULL,
    file_size       BIGINT,
    status          VARCHAR(20) DEFAULT 'UPLOADED',
    uploaded_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE loan_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id         UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    document_type   VARCHAR(50) NOT NULL,
    file_name       VARCHAR(255) NOT NULL,
    file_path       VARCHAR(500) NOT NULL,
    file_size       BIGINT,
    uploaded_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 6. PORTFOLIO SETTINGS ──────────────────────────────────────────────────

CREATE TABLE portfolio_lifecycle_stages (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id  UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    stage         VARCHAR(30) NOT NULL,
    description   VARCHAR(255),
    is_enabled    BOOLEAN NOT NULL DEFAULT true,
    is_required   BOOLEAN NOT NULL DEFAULT false,
    display_order INT NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, stage)
);

CREATE TABLE portfolio_reminder_rules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id    UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    trigger_type    VARCHAR(50) NOT NULL,
    days_offset     INT NOT NULL DEFAULT 0,
    channels        JSONB NOT NULL DEFAULT '["email"]',
    audience_roles  JSONB NOT NULL DEFAULT '["Admin"]',
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_reminder_rules_portfolio ON portfolio_reminder_rules(portfolio_id);

CREATE TABLE portfolio_document_templates (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id          UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    document_type         VARCHAR(50) NOT NULL,
    handling_mode         VARCHAR(20) NOT NULL DEFAULT 'DISABLED',
    template_file_name    VARCHAR(255),
    template_file_path    VARCHAR(500),
    template_uploaded_at  TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, document_type)
);

CREATE TABLE portfolio_export_configs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id    UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    report_type     VARCHAR(50) NOT NULL,
    disabled_fields JSONB NOT NULL DEFAULT '[]',
    updated_by      UUID REFERENCES users(id),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, report_type)
);

-- ── 7. NOTIFICATIONS & AUDIT ───────────────────────────────────────────────

CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    user_id         UUID NOT NULL REFERENCES users(id),
    type            VARCHAR(50) NOT NULL,
    channel         VARCHAR(20) NOT NULL,
    title           VARCHAR(255) NOT NULL,
    message         TEXT NOT NULL,
    reference_type  VARCHAR(50),
    reference_id    UUID,
    is_read         BOOLEAN NOT NULL DEFAULT false,
    sent_at         TIMESTAMPTZ,
    delivery_status VARCHAR(20) DEFAULT 'PENDING',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false;
CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL,
    user_id     UUID,
    action      VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50),
    entity_id   UUID,
    description TEXT,
    ip_address  VARCHAR(50),
    user_role   VARCHAR(20),
    before_state JSONB,
    after_state  JSONB,
    user_agent  VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ
);

CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_tenant_user ON audit_logs(tenant_id, user_id, created_at DESC);

-- ── 8. ASYNC REPORT JOBS ──────────────────────────────────────────────────

CREATE TABLE report_jobs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    created_by      UUID NOT NULL REFERENCES users(id),
    report_type     VARCHAR(50) NOT NULL,
    format          VARCHAR(10) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    date_from       VARCHAR(30),
    date_to         VARCHAR(30),
    fields          JSONB,
    file_key        TEXT,
    file_name       VARCHAR(255),
    file_size       BIGINT,
    row_count       INTEGER,
    error_message   TEXT,
    queued_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_report_jobs_tenant_status ON report_jobs(tenant_id, status);
CREATE INDEX idx_report_jobs_tenant_queued ON report_jobs(tenant_id, queued_at DESC);

-- ── 9. BILLING & SUBSCRIPTIONS ─────────────────────────────────────────────

CREATE TABLE subscription_plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tier            VARCHAR(20) NOT NULL UNIQUE,
    max_lenders     INT NOT NULL,
    max_loans       INT NOT NULL,
    max_users       INT NOT NULL,
    max_portfolios  INT NOT NULL DEFAULT 1,
    max_task_rules  INT NOT NULL DEFAULT 3,
    max_reminder_rules INT NOT NULL DEFAULT 5,
    max_storage_mb  INT NOT NULL DEFAULT 100,
    audit_retention_days INT NOT NULL DEFAULT 30,
    export_formats  JSONB DEFAULT '["CSV"]',
    features        JSONB DEFAULT '[]',
    monthly_price   NUMERIC(10,2) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    plan_id                 UUID NOT NULL REFERENCES subscription_plans(id),
    status                  VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    started_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    current_period_start    DATE,
    current_period_end      DATE,
    cancelled_at            TIMESTAMPTZ,
    stripe_subscription_id  VARCHAR(255),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE billing_transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    amount              NUMERIC(10,2) NOT NULL,
    currency            VARCHAR(3) NOT NULL,
    type                VARCHAR(20) NOT NULL,
    status              VARCHAR(20) NOT NULL,
    payment_provider    VARCHAR(50),
    provider_reference  VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 10. COMMUNICATION CONFIG ───────────────────────────────────────────────

CREATE TABLE tenant_email_configs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) UNIQUE,
    provider    VARCHAR(20) NOT NULL,
    api_key     VARCHAR(500),
    from_email  VARCHAR(255) NOT NULL,
    from_name   VARCHAR(255),
    is_verified BOOLEAN DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tenant_sms_configs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) UNIQUE,
    provider    VARCHAR(20) NOT NULL,
    api_key     VARCHAR(500),
    sender_id   VARCHAR(50),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 11. EXCHANGE RATES ────────────────────────────────────────────────────

CREATE TABLE exchange_rates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    base_currency   VARCHAR(3) NOT NULL,
    target_currency VARCHAR(3) NOT NULL,
    rate            NUMERIC(18,8) NOT NULL,
    effective_date  DATE NOT NULL,
    source          VARCHAR(50),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 12. INFRASTRUCTURE ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS shedlock (
    name       VARCHAR(64) PRIMARY KEY,
    lock_until TIMESTAMPTZ NOT NULL,
    locked_at  TIMESTAMPTZ NOT NULL,
    locked_by  VARCHAR(255) NOT NULL
);

-- ── 13. LEGACY TABLES (entities still reference these) ────────────────────

CREATE TABLE IF NOT EXISTS agreement_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    tagline TEXT DEFAULT '',
    jurisdiction TEXT DEFAULT '',
    clauses JSONB NOT NULL DEFAULT '[]',
    page_config JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS investor_payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lender_id UUID REFERENCES lenders(id) ON DELETE CASCADE,
    method VARCHAR(20) NOT NULL,
    label VARCHAR(100) NOT NULL,
    account_name VARCHAR(255),
    account_number VARCHAR(255),
    bank_name VARCHAR(255),
    branch_code VARCHAR(50),
    mobile_provider VARCHAR(50),
    currency VARCHAR(3) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loan_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID REFERENCES loans(id),
    from_portfolio_id UUID REFERENCES portfolios(id),
    to_portfolio_id UUID REFERENCES portfolios(id),
    moved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 14. SEED DATA ─────────────────────────────────────────────────────────

INSERT INTO subscription_plans (id, tier, max_lenders, max_loans, max_users, max_portfolios, max_task_rules, max_reminder_rules, max_storage_mb, audit_retention_days, export_formats, features, monthly_price) VALUES
(gen_random_uuid(), 'STARTER', 10, 20, 3, 1, 3, 5, 100, 30,
 '["CSV"]',
 '["loan_management","lender_management","repayment_schedule","payment_recording","dashboard","task_management","loan_calculator","notifications_inapp","portfolio_sharing","system_roles","member_management","repayment_reminders","report_portfolio_overview","report_loan_book","report_overdue_aging","export_csv","analytics_overview","kyc_upload","loan_doc_upload","identity_settings","localization_settings","lifecycle_stages","email_platform","two_factor_auth","audit_log_view","google_oauth"]',
 0.00),

(gen_random_uuid(), 'PRO', 100, 500, 20, 5, 20, 30, 2048, 90,
 '["CSV","XLSX"]',
 '["loan_management","lender_management","repayment_schedule","payment_recording","dashboard","task_management","loan_calculator","notifications_inapp","portfolio_sharing","system_roles","member_management","repayment_reminders","report_portfolio_overview","report_loan_book","report_overdue_aging","export_csv","analytics_overview","kyc_upload","loan_doc_upload","identity_settings","localization_settings","lifecycle_stages","email_platform","two_factor_auth","audit_log_view","google_oauth","payment_approval_workflow","role_permission_editing","role_switcher","event_alerts","recurring_tasks","report_all","export_xlsx","analytics_repayments","analytics_portfolio","date_presets_all","document_templates","auto_generate_agreements","repayment_receipts","risk_thresholds","email_custom_domain","sms_notifications","audit_log_export"]',
 29.00),

(gen_random_uuid(), 'MAX', -1, -1, -1, -1, -1, -1, 20480, -1,
 '["CSV","XLSX","PDF"]',
 '["loan_management","lender_management","repayment_schedule","payment_recording","dashboard","task_management","loan_calculator","notifications_inapp","portfolio_sharing","system_roles","member_management","repayment_reminders","report_portfolio_overview","report_loan_book","report_overdue_aging","export_csv","analytics_overview","kyc_upload","loan_doc_upload","identity_settings","localization_settings","lifecycle_stages","email_platform","two_factor_auth","audit_log_view","google_oauth","payment_approval_workflow","role_permission_editing","role_switcher","event_alerts","recurring_tasks","report_all","export_xlsx","analytics_repayments","analytics_portfolio","date_presets_all","document_templates","auto_generate_agreements","repayment_receipts","risk_thresholds","email_custom_domain","sms_notifications","audit_log_export","custom_roles","export_pdf","analytics_financial","lender_statements","whatsapp_notifications","custom_email_templates","field_level_access","api_access","webhooks","white_label"]',
 79.00);
