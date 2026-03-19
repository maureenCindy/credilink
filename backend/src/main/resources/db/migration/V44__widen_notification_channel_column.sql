-- Widen notification_channel to support comma-separated values (e.g. "email,sms,whatsapp")
-- and normalise legacy "both" / "sms_email" values to "email,sms"
ALTER TABLE tenants ALTER COLUMN notification_channel TYPE VARCHAR(50);

UPDATE tenants SET notification_channel = 'email,sms' WHERE notification_channel IN ('both', 'sms_email');
