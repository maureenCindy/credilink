-- Drop lender.preferred_currency and lender.notification_channel.
--
-- Currency now lives on each LenderPaymentMethod (per-account); the lender
-- detail page derives the displayed currency from the default method.
-- Notification channel was a never-read stub on the lender (no dispatcher
-- consumed it) — the field on tenants is unaffected.
ALTER TABLE lenders DROP COLUMN IF EXISTS preferred_currency;
ALTER TABLE lenders DROP COLUMN IF EXISTS notification_channel;
