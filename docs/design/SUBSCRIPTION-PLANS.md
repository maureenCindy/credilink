# RepayIntel — Subscription Plan Design

## Plan Tiers

| | Starter (Free) | Pro ($29/mo) | Max ($79/mo) |
|---|---|---|---|
| **Target user** | Solo borrower, freelancer | Small team, growing portfolio | Organization, multi-portfolio |

---

## Quantitative Limits

| Limit | Starter | Pro | Max |
|---|---|---|---|
| Portfolios | 1 | 5 | Unlimited |
| Lenders per tenant | 10 | 100 | Unlimited |
| Loans per tenant | 20 | 500 | Unlimited |
| Team members per portfolio | 2 | 10 | Unlimited |
| Total team members (tenant) | 3 | 20 | Unlimited |
| Task automation rules per portfolio | 3 | 20 | Unlimited |
| Reminder rules per portfolio | 5 | 30 | Unlimited |
| Document templates per portfolio | 0 | 4 | Unlimited |
| File storage | 100 MB | 2 GB | 20 GB |
| Audit log retention | 30 days | 90 days | Unlimited |

---

## Feature Availability

### Core Features

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Loan management (CRUD, lifecycle) | ✅ | ✅ | ✅ |
| Lender management | ✅ | ✅ | ✅ |
| Repayment schedule (auto-generated) | ✅ | ✅ | ✅ |
| Payment recording | ✅ | ✅ | ✅ |
| Payment approval workflow | — | ✅ | ✅ |
| Dashboard (overview + calendar) | ✅ | ✅ | ✅ |
| Task management (manual) | ✅ | ✅ | ✅ |
| New Loan Calculator | ✅ | ✅ | ✅ |
| Notifications (in-app) | ✅ | ✅ | ✅ |
| Sample portfolio with demo data | ✅ | ✅ | ✅ |

### Team & Collaboration

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Portfolio sharing (invite members) | ✅ (2 members) | ✅ (10 members) | ✅ (unlimited) |
| System roles (Admin, Finance, etc.) | ✅ | ✅ | ✅ |
| Role permission editing | — | ✅ | ✅ |
| Custom roles (create your own) | — | — | ✅ |
| Role switcher (preview as other role) | — | ✅ | ✅ |
| Member suspend/remove | ✅ | ✅ | ✅ |

### Automation & Rules

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Repayment reminders (configurable) | ✅ (5 rules) | ✅ (30 rules) | ✅ (unlimited) |
| Task automation rules | ✅ (3 rules) | ✅ (20 rules) | ✅ (unlimited) |
| Event alerts | — | ✅ | ✅ |
| Recurring tasks | — | ✅ | ✅ |

### Reports & Analytics

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Reports (view) | ✅ (3 reports) | ✅ (all 10) | ✅ (all 10) |
| Export CSV | ✅ | ✅ | ✅ |
| Export XLSX | — | ✅ | ✅ |
| Export PDF | — | — | ✅ |
| Analytics — Overview | ✅ | ✅ | ✅ |
| Analytics — Repayments | — | ✅ | ✅ |
| Analytics — Portfolio | — | ✅ | ✅ |
| Analytics — Financial | — | — | ✅ |
| Date range presets | This Month only | All presets | All presets + custom |

### Documents & Templates

| Feature | Starter | Pro | Max |
|---|---|---|---|
| KYC document upload | ✅ | ✅ | ✅ |
| Loan document upload | ✅ | ✅ | ✅ |
| Document templates (merge fields) | — | ✅ | ✅ |
| Auto-generate loan agreements | — | ✅ | ✅ |
| Repayment receipts | — | ✅ | ✅ |
| Lender statements | — | — | ✅ |

### Portfolio Settings

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Identity (name, tagline, branding) | ✅ | ✅ | ✅ |
| Localization (currency, timezone, etc.) | ✅ | ✅ | ✅ |
| Notification channels | Email only | Email + SMS | Email + SMS + WhatsApp |
| Loan lifecycle stages (toggle on/off) | ✅ | ✅ | ✅ |
| Risk thresholds (calculator) | — | ✅ | ✅ |

### Communication

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Email notifications | ✅ (platform email) | ✅ (custom domain) | ✅ (custom domain) |
| SMS notifications | — | ✅ | ✅ |
| WhatsApp notifications | — | — | ✅ |
| Custom email templates | — | — | ✅ |

### Security & Compliance

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Two-factor authentication (2FA) | ✅ | ✅ | ✅ |
| Audit log (view) | ✅ (30 days) | ✅ (90 days) | ✅ (unlimited) |
| Audit log export | — | ✅ | ✅ |
| Google OAuth login | ✅ | ✅ | ✅ |
| Field-level access control | — | — | ✅ |

### Integration & API

| Feature | Starter | Pro | Max |
|---|---|---|---|
| REST API access | — | — | ✅ |
| Webhook notifications | — | — | ✅ |
| Zapier / Make integration | — | — | ✅ |
| White-label (remove RepayIntel branding) | — | — | ✅ |

---

## Starter Plan — Available Reports (3 of 10)

1. Portfolio Overview
2. Loan Book
3. Overdue & Aging

All other reports show an upgrade prompt.

---

## Feature Keys for Entitlements

These are the `feature_key` values stored in `subscription_plans.features` JSONB and checked by `PlanEnforcementService`:

```json
{
  "starter": {
    "limits": {
      "max_portfolios": 1,
      "max_lenders": 10,
      "max_loans": 20,
      "max_members_per_portfolio": 2,
      "max_members_total": 3,
      "max_task_rules": 3,
      "max_reminder_rules": 5,
      "max_document_templates": 0,
      "max_storage_mb": 100,
      "audit_retention_days": 30
    },
    "features": [
      "loan_management",
      "lender_management",
      "repayment_schedule",
      "payment_recording",
      "dashboard",
      "task_management",
      "loan_calculator",
      "notifications_inapp",
      "portfolio_sharing",
      "system_roles",
      "member_management",
      "repayment_reminders",
      "report_portfolio_overview",
      "report_loan_book",
      "report_overdue_aging",
      "export_csv",
      "analytics_overview",
      "kyc_upload",
      "loan_doc_upload",
      "identity_settings",
      "localization_settings",
      "lifecycle_stages",
      "email_platform",
      "two_factor_auth",
      "audit_log_view",
      "google_oauth"
    ]
  },
  "pro": {
    "limits": {
      "max_portfolios": 5,
      "max_lenders": 100,
      "max_loans": 500,
      "max_members_per_portfolio": 10,
      "max_members_total": 20,
      "max_task_rules": 20,
      "max_reminder_rules": 30,
      "max_document_templates": 4,
      "max_storage_mb": 2048,
      "audit_retention_days": 90
    },
    "features": [
      "...all starter features...",
      "payment_approval_workflow",
      "role_permission_editing",
      "role_switcher",
      "event_alerts",
      "recurring_tasks",
      "report_all",
      "export_xlsx",
      "analytics_repayments",
      "analytics_portfolio",
      "date_presets_all",
      "document_templates",
      "auto_generate_agreements",
      "repayment_receipts",
      "risk_thresholds",
      "email_custom_domain",
      "sms_notifications",
      "audit_log_export"
    ]
  },
  "max": {
    "limits": {
      "max_portfolios": -1,
      "max_lenders": -1,
      "max_loans": -1,
      "max_members_per_portfolio": -1,
      "max_members_total": -1,
      "max_task_rules": -1,
      "max_reminder_rules": -1,
      "max_document_templates": -1,
      "max_storage_mb": 20480,
      "audit_retention_days": -1
    },
    "features": [
      "...all pro features...",
      "custom_roles",
      "export_pdf",
      "analytics_financial",
      "lender_statements",
      "whatsapp_notifications",
      "custom_email_templates",
      "field_level_access",
      "api_access",
      "webhooks",
      "zapier_integration",
      "white_label"
    ]
  }
}
```

(`-1` = unlimited)

---

## Enforcement Points

| Where | What to check | How |
|---|---|---|
| Portfolio creation | `max_portfolios` | Count tenant's portfolios |
| Lender creation | `max_lenders` | Count tenant's lenders |
| Loan creation | `max_loans` | Count tenant's loans |
| Member invite | `max_members_per_portfolio` + `max_members_total` | Count portfolio members + tenant total |
| Task rule creation | `max_task_rules` | Count portfolio's rules |
| Reminder rule creation | `max_reminder_rules` | Count portfolio's rules |
| Template upload | `max_document_templates` | Count portfolio's templates |
| Export button | `export_csv`, `export_xlsx`, `export_pdf` | Feature flag check |
| Report access | `report_all` or specific report keys | Feature flag check |
| Analytics sub-page | `analytics_repayments`, etc. | Feature flag check |
| Settings tab access | `risk_thresholds`, `role_permission_editing` | Feature flag check |

---

## Trial Flow

1. New signup → Starter plan active (free, no trial needed)
2. User clicks "Upgrade" → selects Pro or Max
3. 14-day free trial of selected plan (full features)
4. Trial ends → auto-downgrade to Starter if no payment method
5. Payment method added during trial → auto-convert to paid at trial end
6. Downgrade: applied at end of current billing period, enforce limits gracefully (show warnings, don't delete data)
