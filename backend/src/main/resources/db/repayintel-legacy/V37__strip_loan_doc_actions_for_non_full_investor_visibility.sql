-- Remove loan document actions (View Documents, Upload Documents, Delete Documents) from any
-- staff group whose investor field visibility is not "full". Loan documents may contain
-- investor details, so access should only be granted when the group has full investor visibility.

UPDATE staff_groups
SET feature_access = jsonb_set(
    feature_access,
    '{loans,actions}',
    (
        SELECT COALESCE(jsonb_agg(action), '[]'::jsonb)
        FROM jsonb_array_elements_text(feature_access -> 'loans' -> 'actions') AS action
        WHERE action NOT IN ('View Documents', 'Upload Documents', 'Delete Documents')
    )
)
WHERE feature_access -> 'loans' -> 'actions' IS NOT NULL
  AND field_visibility ->> 'investors' IS NOT NULL
  AND field_visibility ->> 'investors' != 'full';
