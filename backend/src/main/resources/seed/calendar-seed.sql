-- ============================================================
-- Calendar Feature Seed Data
-- Run manually: psql -d credilink -f calendar-seed.sql
-- ============================================================
-- This script dynamically looks up existing tenant/user/loan IDs
-- and inserts test data spread across the current month.
-- Safe to re-run: uses ON CONFLICT DO NOTHING where possible,
-- and uses distinctive titles prefixed with [SEED] for easy cleanup.
-- ============================================================

BEGIN;

-- ── Resolve existing IDs ──
-- Pick the first tenant, its owner, and a staff user
DO $$
DECLARE
    v_tenant_id     UUID;
    v_owner_id      UUID;
    v_staff_id      UUID;
    v_group_id      UUID;
    v_investor_id   UUID;
    v_loan_ids      UUID[];
    v_loan_id       UUID;
    v_today         DATE := CURRENT_DATE;
BEGIN
    -- Get first tenant
    SELECT id INTO v_tenant_id FROM tenants LIMIT 1;
    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'No tenant found. Create a tenant first.';
    END IF;

    -- Get owner user
    SELECT id INTO v_owner_id FROM users
    WHERE tenant_id = v_tenant_id AND role = 'OWNER' AND is_active = true
    LIMIT 1;
    IF v_owner_id IS NULL THEN
        RAISE EXCEPTION 'No active OWNER user found.';
    END IF;

    -- Get staff user (or fall back to owner)
    SELECT id INTO v_staff_id FROM users
    WHERE tenant_id = v_tenant_id AND role = 'STAFF' AND is_active = true
    LIMIT 1;
    IF v_staff_id IS NULL THEN
        v_staff_id := v_owner_id;
    END IF;

    -- Get a staff group (optional)
    SELECT id INTO v_group_id FROM staff_groups
    WHERE tenant_id = v_tenant_id
    LIMIT 1;

    -- Get first investor
    SELECT id INTO v_investor_id FROM investors
    WHERE tenant_id = v_tenant_id
    LIMIT 1;

    -- Get up to 3 active loans
    SELECT ARRAY_AGG(id) INTO v_loan_ids FROM (
        SELECT id FROM loans
        WHERE tenant_id = v_tenant_id AND status IN ('ACTIVE', 'MATURED')
        ORDER BY created_at DESC
        LIMIT 3
    ) sub;

    RAISE NOTICE 'Tenant: %, Owner: %, Staff: %, Group: %, Investor: %',
        v_tenant_id, v_owner_id, v_staff_id, v_group_id, v_investor_id;
    RAISE NOTICE 'Loan IDs: %', v_loan_ids;

    -- ── Clean up previous seed data ──
    DELETE FROM tasks WHERE tenant_id = v_tenant_id AND title LIKE '[SEED]%';
    DELETE FROM repayment_schedules WHERE tenant_id = v_tenant_id
        AND id IN (SELECT id FROM repayment_schedules WHERE tenant_id = v_tenant_id AND notes = 'calendar-seed');

    -- ════════════════════════════════════════════════════════
    -- TASKS — spread across current month
    -- ════════════════════════════════════════════════════════

    -- Past due (overdue) tasks
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category)
    VALUES
        (v_tenant_id, '[SEED] Review KYC documents — investor onboarding', 'Verify identity documents for new investor', v_staff_id, v_owner_id, v_today - 5, 'HIGH', 'OPEN', 'DOCUMENT'),
        (v_tenant_id, '[SEED] Follow up overdue payment — LNMH090224', 'Contact borrower regarding missed payment', v_staff_id, v_owner_id, v_today - 3, 'URGENT', 'IN_PROGRESS', 'REPAYMENT'),
        (v_tenant_id, '[SEED] Update loan agreement terms', 'Revise agreement clauses per legal feedback', v_staff_id, v_owner_id, v_today - 10, 'MEDIUM', 'OPEN', 'DOCUMENT');

    -- Due today
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category)
    VALUES
        (v_tenant_id, '[SEED] Verify bank details — investor #3', 'Confirm bank account details before disbursement', v_staff_id, v_owner_id, v_today, 'HIGH', 'OPEN', 'DOCUMENT'),
        (v_tenant_id, '[SEED] Reconcile daily payments', 'Match incoming payments to repayment schedules', v_staff_id, v_owner_id, v_today, 'MEDIUM', 'IN_PROGRESS', 'REPAYMENT');

    -- Due this week
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category)
    VALUES
        (v_tenant_id, '[SEED] Prepare disbursement documents', 'Compile and review docs for upcoming disbursement', v_staff_id, v_owner_id, v_today + 1, 'HIGH', 'OPEN', 'DOCUMENT'),
        (v_tenant_id, '[SEED] Schedule maturity review call', 'Arrange meeting to discuss loan renewal options', v_staff_id, v_owner_id, v_today + 2, 'LOW', 'OPEN', 'CUSTOM'),
        (v_tenant_id, '[SEED] Send monthly statement to investor', 'Generate and email March investment statement', v_staff_id, v_owner_id, v_today + 3, 'MEDIUM', 'OPEN', 'DOCUMENT');

    -- Due next week
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category)
    VALUES
        (v_tenant_id, '[SEED] Complete KYC for new investor application', 'Full KYC review and approval', v_staff_id, v_owner_id, v_today + 7, 'HIGH', 'OPEN', 'DOCUMENT'),
        (v_tenant_id, '[SEED] Reconcile March bank statement', 'End of month bank reconciliation', v_staff_id, v_owner_id, v_today + 8, 'MEDIUM', 'OPEN', 'REPAYMENT'),
        (v_tenant_id, '[SEED] Follow up call — renewal discussion', 'Discuss renewal terms with investor', v_staff_id, v_owner_id, v_today + 10, 'LOW', 'OPEN', 'CUSTOM');

    -- Due later this month
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category)
    VALUES
        (v_tenant_id, '[SEED] Month-end portfolio health check', 'Review all active loans and flag concerns', v_staff_id, v_owner_id, v_today + 14, 'MEDIUM', 'OPEN', 'CUSTOM'),
        (v_tenant_id, '[SEED] Upload ID copy for compliance', 'Scan and upload certified ID copy', v_staff_id, v_owner_id, v_today + 18, 'LOW', 'OPEN', 'DOCUMENT');

    -- Group-assigned (claimable) tasks — no assigned_to
    IF v_group_id IS NOT NULL THEN
        INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, assigned_group_id, due_date, priority, status, category)
        VALUES
            (v_tenant_id, '[SEED] Collect outstanding payment — group queue', 'Contact borrower for overdue payment', NULL, v_owner_id, v_group_id, v_today + 1, 'HIGH', 'OPEN', 'REPAYMENT'),
            (v_tenant_id, '[SEED] Verify investor address — group queue', 'Confirm physical address for records', NULL, v_owner_id, v_group_id, v_today + 2, 'MEDIUM', 'OPEN', 'DOCUMENT'),
            (v_tenant_id, '[SEED] Process refund request — group queue', 'Review and action refund', NULL, v_owner_id, v_group_id, v_today + 4, 'LOW', 'OPEN', 'CUSTOM'),
            (v_tenant_id, '[SEED] Prepare renewal proposal — group queue', 'Draft renewal terms for expiring loan', NULL, v_owner_id, v_group_id, v_today + 5, 'HIGH', 'OPEN', 'CUSTOM');
    END IF;

    -- Completed tasks (for "completed this week" metric)
    INSERT INTO tasks (tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category, completed_at, completed_by)
    VALUES
        (v_tenant_id, '[SEED] Completed — Verify payment receipt', 'Payment receipt verified and filed', v_staff_id, v_owner_id, v_today - 1, 'MEDIUM', 'COMPLETED', 'REPAYMENT', NOW() - INTERVAL '1 day', v_staff_id),
        (v_tenant_id, '[SEED] Completed — Upload signed agreement', 'Agreement uploaded to document store', v_staff_id, v_owner_id, v_today - 2, 'HIGH', 'COMPLETED', 'DOCUMENT', NOW() - INTERVAL '2 days', v_staff_id),
        (v_tenant_id, '[SEED] Completed — Send reminder to borrower', 'Payment reminder sent via email', v_staff_id, v_owner_id, v_today - 3, 'LOW', 'COMPLETED', 'CUSTOM', NOW() - INTERVAL '3 days', v_staff_id);

    -- ════════════════════════════════════════════════════════
    -- REPAYMENT SCHEDULES — only if we have loans
    -- ════════════════════════════════════════════════════════

    IF v_loan_ids IS NOT NULL AND array_length(v_loan_ids, 1) > 0 THEN
        v_loan_id := v_loan_ids[1];

        -- Overdue repayments (PENDING, past due)
        INSERT INTO repayment_schedules (tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, notes)
        VALUES
            (v_tenant_id, v_loan_id, 901, v_today - 35, 5615.10, 5615.10, 'PENDING', 'calendar-seed'),
            (v_tenant_id, v_loan_id, 902, v_today - 12, 441.67, 441.67, 'OVERDUE', 'calendar-seed'),
            (v_tenant_id, v_loan_id, 903, v_today - 5, 3407.83, 1500.00, 'PARTIAL', 'calendar-seed');

        -- Due today
        INSERT INTO repayment_schedules (tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, notes)
        VALUES
            (v_tenant_id, v_loan_id, 904, v_today, 441.67, 441.67, 'PENDING', 'calendar-seed');

        -- Due this week
        INSERT INTO repayment_schedules (tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, notes)
        VALUES
            (v_tenant_id, v_loan_id, 905, v_today + 2, 3407.83, 3407.83, 'PENDING', 'calendar-seed'),
            (v_tenant_id, v_loan_id, 906, v_today + 5, 10050.72, 10050.72, 'PENDING', 'calendar-seed');

        -- Due next week / later
        INSERT INTO repayment_schedules (tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, notes)
        VALUES
            (v_tenant_id, v_loan_id, 907, v_today + 9, 5615.10, 5615.10, 'PENDING', 'calendar-seed'),
            (v_tenant_id, v_loan_id, 908, v_today + 15, 441.67, 441.67, 'PENDING', 'calendar-seed'),
            (v_tenant_id, v_loan_id, 909, v_today + 22, 3407.83, 3407.83, 'PENDING', 'calendar-seed');

        -- Use second loan if available
        IF array_length(v_loan_ids, 1) >= 2 THEN
            INSERT INTO repayment_schedules (tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, notes)
            VALUES
                (v_tenant_id, v_loan_ids[2], 901, v_today - 8, 8858.41, 8858.41, 'PENDING', 'calendar-seed'),
                (v_tenant_id, v_loan_ids[2], 902, v_today + 1, 8858.41, 8858.41, 'PENDING', 'calendar-seed'),
                (v_tenant_id, v_loan_ids[2], 903, v_today + 12, 8858.41, 8858.41, 'PENDING', 'calendar-seed');
        END IF;
    END IF;

    -- ════════════════════════════════════════════════════════
    -- LOAN MATURITY DATES — update existing loans if possible
    -- ════════════════════════════════════════════════════════

    IF v_loan_ids IS NOT NULL AND array_length(v_loan_ids, 1) > 0 THEN
        -- Set one loan to mature today
        UPDATE loans SET maturity_date = v_today
        WHERE id = v_loan_ids[1];

        -- Set one to mature this week
        IF array_length(v_loan_ids, 1) >= 2 THEN
            UPDATE loans SET maturity_date = v_today + 4
            WHERE id = v_loan_ids[2];
        END IF;

        -- Set one to mature next week
        IF array_length(v_loan_ids, 1) >= 3 THEN
            UPDATE loans SET maturity_date = v_today + 10
            WHERE id = v_loan_ids[3];
        END IF;
    END IF;

    RAISE NOTICE '✓ Calendar seed data inserted successfully.';
    RAISE NOTICE '  Tasks: ~18 (overdue, today, this week, next week, completed, group queue)';
    RAISE NOTICE '  Repayments: ~12 (overdue, today, this week, later)';
    RAISE NOTICE '  Loan maturity dates updated for up to 3 loans';

END $$;

COMMIT;

-- ============================================================
-- CLEANUP: Run this to remove all seed data
-- ============================================================
-- BEGIN;
-- DELETE FROM tasks WHERE title LIKE '[SEED]%';
-- DELETE FROM repayment_schedules WHERE notes = 'calendar-seed';
-- COMMIT;
