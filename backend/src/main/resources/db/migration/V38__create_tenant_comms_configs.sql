-- Tenant email configuration (SMTP for now, extensible to SendGrid/Mailgun etc.)
CREATE TABLE tenant_email_configs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    provider    VARCHAR(30)  NOT NULL DEFAULT 'SMTP',
    smtp_host   VARCHAR(255),
    smtp_port   INTEGER,
    smtp_username VARCHAR(500),
    smtp_password VARCHAR(500),
    from_address  VARCHAR(255),
    from_name     VARCHAR(255),
    enabled     BOOLEAN NOT NULL DEFAULT FALSE,
    verified    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tenant SMS configuration (generic HTTP webhook)
CREATE TABLE tenant_sms_configs (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    webhook_url    VARCHAR(500),
    http_method    VARCHAR(10) NOT NULL DEFAULT 'POST',
    headers        TEXT,
    body_template  TEXT,
    from_name      VARCHAR(255),
    enabled        BOOLEAN NOT NULL DEFAULT FALSE,
    verified       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
