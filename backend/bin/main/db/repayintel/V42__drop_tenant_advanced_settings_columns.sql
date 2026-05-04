-- Drop the 13 tenant-level columns that backed the (now-removed) Advanced Settings tab.
-- Audit confirmed zero runtime readers for any of these — the only writer was the dropped
-- UI, and Hibernate has no @Column for them after the entity cleanup. Each column carried
-- "default for new portfolios" semantics, but in practice the portfolio creation flow never
-- read them (defaults are set at the Portfolio entity level instead).
--
-- Kept: `task_activation_days_before` (read by NotificationScheduler), name, slug, country,
-- phone, tagline, brand_color, logo_url, plus the identity/billing/status columns.

ALTER TABLE tenants DROP COLUMN IF EXISTS preferred_currency;
ALTER TABLE tenants DROP COLUMN IF EXISTS timezone;
ALTER TABLE tenants DROP COLUMN IF EXISTS notification_channel;
ALTER TABLE tenants DROP COLUMN IF EXISTS date_format;
ALTER TABLE tenants DROP COLUMN IF EXISTS number_format;
ALTER TABLE tenants DROP COLUMN IF EXISTS fiscal_year_start_month;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_verdict_green_max_rate;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_verdict_green_max_tenor;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_verdict_amber_max_rate;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_verdict_amber_max_tenor;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_quiet_hours_start;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_quiet_hours_end;
ALTER TABLE tenants DROP COLUMN IF EXISTS default_max_reminders_per_loan;
