-- Upgrade Sindiso Mpofu's tenant to MAX plan
UPDATE tenants
SET subscription_tier = 'MAX'
WHERE owner_user_id IN (
    SELECT id FROM users WHERE first_name = 'Sindiso' AND last_name = 'Mpofu'
);
