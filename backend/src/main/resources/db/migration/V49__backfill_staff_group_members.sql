-- Backfill staff_group_members from users.staff_group_id
-- so that the junction table is the single source of group membership.
INSERT INTO staff_group_members (id, group_id, user_id, tenant_id, joined_at)
SELECT gen_random_uuid(), u.staff_group_id, u.id, u.tenant_id, NOW()
FROM users u
WHERE u.staff_group_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM staff_group_members sgm
    WHERE sgm.group_id = u.staff_group_id AND sgm.user_id = u.id
  );
