-- Downgrade Sindiso Mpofu's tenant to STARTER for testing upgrade flow
UPDATE tenants
SET subscription_tier = 'STARTER'
WHERE owner_user_id IN (
    SELECT id FROM users WHERE first_name = 'Sindiso' AND last_name = 'Mpofu'
);
