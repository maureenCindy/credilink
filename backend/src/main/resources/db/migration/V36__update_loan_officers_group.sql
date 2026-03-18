-- Update the Loan Officers group for Sindiso Mpofu's tenant with full feature access config
-- and reference-level investor visibility. Also make it a non-system (editable) group.
UPDATE staff_groups
SET
    is_system = false,
    feature_access = '{
        "investors":  {"enabled": true,  "actions": ["View List", "View Profile"]},
        "loans":      {"enabled": true,  "actions": ["View List", "View Detail", "Create", "Edit", "Change Status", "View Documents", "Upload Documents"]},
        "repayments": {"enabled": true,  "actions": ["View Schedule", "Record Payment", "Upload Proof", "View Documents"]},
        "payments":   {"enabled": true,  "actions": ["View"]},
        "tasks":      {"enabled": true,  "actions": ["View Own", "Create", "Mark Complete"]},
        "reports":    {"enabled": false, "actions": []},
        "auditlogs":  {"enabled": false, "actions": []}
    }'::jsonb,
    field_visibility = '{
        "investors":  "reference",
        "loans":      "standard",
        "repayments": "standard",
        "payments":   "basic",
        "tasks":      "full",
        "reports":    "none",
        "auditlogs":  "none"
    }'::jsonb
WHERE tenant_id IN (
    SELECT id FROM tenants
    WHERE owner_user_id IN (
        SELECT id FROM users WHERE first_name = 'Sindiso' AND last_name = 'Mpofu'
    )
)
AND LOWER(name) LIKE '%loan officer%';
