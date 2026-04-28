-- Permission cleanup on portfolio_roles.permissions JSONB:
--   1. "Record Payment" moves from repayments.actions → payments.actions. Recording inserts a
--      payments row, and the controller already enforces payments:create — keeping the gate on
--      payments eliminates the previous UI-vs-server divergence.
--   2. payments.actions: rename "Verify" → "Approve" and "Dispute" → "Reject" so payment-side
--      verbs match the rest of the registry (loans:Approve/Reject, generic CRUD-style language).
--
-- Idempotent: each step checks for the source token before mutating.

-- ── 1. Record Payment: repayments → payments ──

-- 1a. Add Record Payment to payments.actions for any role that currently has it on repayments.
--     Three branches: (a) no payments key yet, (b) payments key exists without actions, (c) payments
--     has actions but doesn't already include Record Payment.
UPDATE portfolio_roles
SET permissions =
    CASE
        WHEN NOT (permissions ? 'payments') THEN
            permissions || jsonb_build_object('payments',
                jsonb_build_object('enabled', true, 'actions', jsonb_build_array('Record Payment'))
            )
        WHEN permissions->'payments'->'actions' IS NULL THEN
            jsonb_set(permissions, '{payments,actions}', jsonb_build_array('Record Payment'))
        WHEN NOT (permissions->'payments'->'actions' @> '["Record Payment"]'::jsonb) THEN
            jsonb_set(permissions, '{payments,actions}',
                permissions->'payments'->'actions' || jsonb_build_array('Record Payment')
            )
        ELSE permissions
    END
WHERE permissions->'repayments'->'actions' @> '["Record Payment"]'::jsonb;

-- 1b. Remove Record Payment from repayments.actions (filter it out of the array).
UPDATE portfolio_roles
SET permissions = jsonb_set(
    permissions,
    '{repayments,actions}',
    COALESCE(
        (SELECT jsonb_agg(value)
           FROM jsonb_array_elements_text(permissions->'repayments'->'actions') AS value
          WHERE value <> 'Record Payment'),
        '[]'::jsonb
    )
)
WHERE permissions->'repayments'->'actions' @> '["Record Payment"]'::jsonb;

-- ── 2. Verify → Approve, Dispute → Reject (only on payments.actions) ──

-- Build a fresh actions array with the rename applied. Single UPDATE per token; idempotent.
UPDATE portfolio_roles
SET permissions = jsonb_set(
    permissions,
    '{payments,actions}',
    COALESCE(
        (SELECT jsonb_agg(
                  CASE
                      WHEN value = 'Verify' THEN 'Approve'
                      WHEN value = 'Dispute' THEN 'Reject'
                      ELSE value
                  END
                )
           FROM jsonb_array_elements_text(permissions->'payments'->'actions') AS value),
        '[]'::jsonb
    )
)
WHERE permissions->'payments'->'actions' @> '["Verify"]'::jsonb
   OR permissions->'payments'->'actions' @> '["Dispute"]'::jsonb;
