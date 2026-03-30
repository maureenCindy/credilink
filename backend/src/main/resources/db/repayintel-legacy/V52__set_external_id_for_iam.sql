-- Set external_id = id::text on all existing users.
-- IAM's JwtClaimsEnricher uses external_id to look up the RepayIntel User.
-- Also sets auth_provider = 'otp' for passwordless users (RepayIntel default).

UPDATE users SET external_id = id::text WHERE external_id IS NULL;
UPDATE users SET auth_provider = 'otp' WHERE auth_provider = 'LOCAL';
