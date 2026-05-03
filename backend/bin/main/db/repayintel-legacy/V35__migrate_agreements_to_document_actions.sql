-- Migrate 'agreements' entity from staff group configs into document actions on parent entities.
-- Existing 'agreements' permissions map to 'loans' document actions:
--   View        → View Documents
--   Create      → Upload Documents
--   Edit        → Upload Documents (already covered)
--   Delete      → Delete Documents
--   Download    → View Documents (already covered)

-- 1. For each staff group that has 'agreements' enabled, add document actions to 'loans'
UPDATE staff_groups
SET feature_access = (
    feature_access
    -- Add document actions to loans if agreements was enabled
    || jsonb_build_object(
        'loans', CASE
            WHEN feature_access->'loans' IS NOT NULL THEN
                jsonb_build_object(
                    'enabled', COALESCE((feature_access->'loans'->>'enabled')::boolean, false),
                    'actions', (
                        SELECT jsonb_agg(DISTINCT action)
                        FROM (
                            SELECT jsonb_array_elements_text(
                                COALESCE(feature_access->'loans'->'actions', '[]'::jsonb)
                            ) AS action
                            UNION
                            SELECT unnest(ARRAY['View Documents', 'Upload Documents', 'Delete Documents'])
                        ) AS combined
                    )
                )
            ELSE
                jsonb_build_object(
                    'enabled', true,
                    'actions', '["View Detail", "View Documents", "Upload Documents", "Delete Documents"]'::jsonb
                )
            END
    )
    -- Remove 'agreements' key
    - 'agreements'
)
WHERE feature_access ? 'agreements'
  AND (feature_access->'agreements'->>'enabled')::boolean = true;

-- 2. Remove 'agreements' from groups where it existed but was disabled
UPDATE staff_groups
SET feature_access = feature_access - 'agreements'
WHERE feature_access ? 'agreements';

-- 3. Remove 'agreements' from field_visibility
UPDATE staff_groups
SET field_visibility = field_visibility - 'agreements'
WHERE field_visibility ? 'agreements';
