-- =============================================================================
-- CrediLink Test Data Seed Script
-- Run manually: psql -U credilink -d credilink -f test_data.sql
-- This script uses the FIRST tenant and FIRST owner user it finds.
-- Safe to run multiple times (uses ON CONFLICT DO NOTHING where possible).
-- =============================================================================

DO $$
DECLARE
    v_tenant_id  UUID;
    v_owner_id   UUID;
    v_staff_id   UUID;
    -- Investors
    v_inv1_id    UUID := gen_random_uuid();
    v_inv2_id    UUID := gen_random_uuid();
    v_inv3_id    UUID := gen_random_uuid();
    -- Loans
    v_loan1_id   UUID := gen_random_uuid();
    v_loan2_id   UUID := gen_random_uuid();
    -- Tasks
    v_parent1_id UUID := gen_random_uuid();
    v_sub1a_id   UUID := gen_random_uuid();
    v_sub1b_id   UUID := gen_random_uuid();
    v_sub1c_id   UUID := gen_random_uuid();
    v_parent2_id UUID := gen_random_uuid();
    v_sub2a_id   UUID := gen_random_uuid();
    v_sub2b_id   UUID := gen_random_uuid();
    v_doc_task_id UUID := gen_random_uuid();
    v_custom_task_id UUID := gen_random_uuid();
    -- Payment methods
    v_pm1_id     UUID := gen_random_uuid();
    v_pm2_id     UUID := gen_random_uuid();
    v_pm3_id     UUID := gen_random_uuid();
    v_pm4_id     UUID := gen_random_uuid();
    v_pm5_id     UUID := gen_random_uuid();
BEGIN
    -- Resolve tenant and user
    SELECT id INTO v_tenant_id FROM tenants LIMIT 1;
    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'No tenant found. Create a tenant first.';
    END IF;

    SELECT id INTO v_owner_id FROM users WHERE tenant_id = v_tenant_id AND role = 'OWNER' LIMIT 1;
    IF v_owner_id IS NULL THEN
        SELECT id INTO v_owner_id FROM users WHERE tenant_id = v_tenant_id LIMIT 1;
    END IF;

    SELECT id INTO v_staff_id FROM users WHERE tenant_id = v_tenant_id AND role = 'STAFF' LIMIT 1;
    IF v_staff_id IS NULL THEN
        v_staff_id := v_owner_id;
    END IF;

    RAISE NOTICE 'Using tenant=%, owner=%, staff=%', v_tenant_id, v_owner_id, v_staff_id;

    -- =========================================================================
    -- INVESTORS
    -- =========================================================================
    INSERT INTO investors (id, tenant_id, investor_code, surname, first_name, email, phone, national_id, physical_address, preferred_currencies, preferred_channels, bank_name, bank_account_number, bank_branch_code, tax_id, status, created_by, created_at, updated_at)
    VALUES
        (v_inv1_id, v_tenant_id, 'INV-JK001', 'Kamau', 'James', 'james.kamau@example.com', '+254711000001', '12345678', '123 Kenyatta Ave, Nairobi', 'KES', 'EMAIL', 'KCB Bank', '1234567890', '001', 'A001234567X', 'ACTIVE', v_owner_id, now(), now()),
        (v_inv2_id, v_tenant_id, 'INV-AN002', 'Njeri', 'Amina', 'amina.njeri@example.com', '+254722000002', '87654321', '45 Moi Avenue, Mombasa', 'KES,USD', 'EMAIL,SMS', 'Equity Bank', '9876543210', '002', 'B009876543Y', 'ACTIVE', v_owner_id, now(), now()),
        (v_inv3_id, v_tenant_id, 'INV-DW003', 'Wanjiku', 'David', 'david.wanjiku@example.com', '+254733000003', '11223344', '78 Uhuru Highway, Kisumu', 'KES,EUR', 'SMS', NULL, NULL, NULL, NULL, 'ACTIVE', v_owner_id, now(), now())
    ON CONFLICT DO NOTHING;

    -- Next of kin
    INSERT INTO next_of_kin (id, tenant_id, investor_id, full_name, relationship, phone, email, created_at, updated_at)
    VALUES
        (gen_random_uuid(), v_tenant_id, v_inv1_id, 'Mary Kamau', 'Spouse', '+254711100001', 'mary.kamau@example.com', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_inv2_id, 'Hassan Njeri', 'Brother', '+254722200002', NULL, now(), now()),
        (gen_random_uuid(), v_tenant_id, v_inv3_id, 'Grace Wanjiku', 'Sister', '+254733300003', 'grace.w@example.com', now(), now())
    ON CONFLICT DO NOTHING;

    -- =========================================================================
    -- INVESTOR PAYMENT METHODS
    -- =========================================================================
    INSERT INTO investor_payment_methods (id, investor_id, method, label, account_name, account_number, bank_name, branch_code, mobile_provider, is_default, tenant_id, created_at, updated_at)
    VALUES
        -- James Kamau: bank (default) + M-Pesa
        (v_pm1_id, v_inv1_id, 'BANK_TRANSFER', 'KCB Current Account', 'James Kamau', '1234567890', 'KCB Bank', '001', NULL, true, v_tenant_id, now(), now()),
        (v_pm2_id, v_inv1_id, 'MOBILE_MONEY', 'M-Pesa', 'James Kamau', '0711000001', NULL, NULL, 'M-PESA', false, v_tenant_id, now(), now()),
        -- Amina Njeri: bank (default) + cash
        (v_pm3_id, v_inv2_id, 'BANK_TRANSFER', 'Equity Savings', 'Amina Njeri', '9876543210', 'Equity Bank', '002', NULL, true, v_tenant_id, now(), now()),
        (v_pm4_id, v_inv2_id, 'CASH', 'Cash Collection', NULL, NULL, NULL, NULL, NULL, false, v_tenant_id, now(), now()),
        -- David Wanjiku: M-Pesa only
        (v_pm5_id, v_inv3_id, 'MOBILE_MONEY', 'Safaricom M-Pesa', 'David Wanjiku', '0733000003', NULL, NULL, 'M-PESA', true, v_tenant_id, now(), now())
    ON CONFLICT DO NOTHING;

    -- =========================================================================
    -- LOANS
    -- =========================================================================
    INSERT INTO loans (id, tenant_id, loan_code, investor_id, interest_model, currency, proceeds, principal_amount, interest_rate, effective_rate, disbursement_date, maturity_date, repayment_periods, tenor_months, total_interest, maturity_amount, monthly_repayment, status, created_by, created_at, updated_at)
    VALUES
        (v_loan1_id, v_tenant_id, 'LN-2026-001', v_inv1_id, 'SIMPLE', 'KES', 500000.00, 500000.00, 0.120000, 0.120000, '2026-01-15', '2026-07-15', 6, 6.00, 30000.00, 530000.00, 88333.33, 'ACTIVE', v_owner_id, now(), now()),
        (v_loan2_id, v_tenant_id, 'LN-2026-002', v_inv2_id, 'SIMPLE', 'KES', 1000000.00, 1000000.00, 0.100000, 0.100000, '2026-02-01', '2026-08-01', 6, 6.00, 50000.00, 1050000.00, 175000.00, 'ACTIVE', v_owner_id, now(), now())
    ON CONFLICT DO NOTHING;

    -- Repayment schedules for loan 1
    INSERT INTO repayment_schedules (id, tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, actual_amount_paid, payment_date, status, created_at, updated_at)
    VALUES
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 1, '2026-02-15', 88333.33, 0.00, 88333.33, '2026-02-14', 'PAID', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 2, '2026-03-15', 88333.33, 0.00, 88333.33, '2026-03-14', 'PAID', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 3, '2026-04-15', 88333.34, 88333.34, NULL, NULL, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 4, '2026-05-15', 88333.33, 88333.33, NULL, NULL, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 5, '2026-06-15', 88333.33, 88333.33, NULL, NULL, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan1_id, 6, '2026-07-15', 88333.34, 88333.34, NULL, NULL, 'PENDING', now(), now())
    ON CONFLICT DO NOTHING;

    -- Repayment schedules for loan 2
    INSERT INTO repayment_schedules (id, tenant_id, loan_id, period_number, due_date, expected_amount, outstanding_balance, status, created_at, updated_at)
    VALUES
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 1, '2026-03-01', 175000.00, 175000.00, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 2, '2026-04-01', 175000.00, 175000.00, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 3, '2026-05-01', 174999.99, 174999.99, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 4, '2026-06-01', 175000.01, 175000.01, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 5, '2026-07-01', 175000.00, 175000.00, 'PENDING', now(), now()),
        (gen_random_uuid(), v_tenant_id, v_loan2_id, 6, '2026-08-01', 175000.00, 175000.00, 'PENDING', now(), now())
    ON CONFLICT DO NOTHING;

    -- =========================================================================
    -- TASKS — Parent + Sub-tasks (repayment hierarchy)
    -- =========================================================================

    -- Parent task for Loan 1
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, loan_id, priority, status, category, created_at, updated_at)
    VALUES (v_parent1_id, v_tenant_id, 'Manage loan LN-2026-001', 'Oversee all repayment collections for James Kamau loan', v_staff_id, v_owner_id, v_loan1_id, 'HIGH', 'IN_PROGRESS', 'REPAYMENT', now(), now())
    ON CONFLICT DO NOTHING;

    -- Sub-tasks for Loan 1 (repayment tasks)
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, loan_id, due_date, priority, status, parent_task_id, category, completed_at, created_at, updated_at)
    VALUES
        (v_sub1a_id, v_tenant_id, 'Collect repayment #1 - KES 88,333', 'Period 1 repayment for loan LN-2026-001', v_staff_id, v_owner_id, v_loan1_id, '2026-02-15', 'HIGH', 'COMPLETED', v_parent1_id, 'REPAYMENT', '2026-02-14 10:30:00', now(), now()),
        (v_sub1b_id, v_tenant_id, 'Collect repayment #2 - KES 88,333', 'Period 2 repayment for loan LN-2026-001', v_staff_id, v_owner_id, v_loan1_id, '2026-03-15', 'HIGH', 'COMPLETED', v_parent1_id, 'REPAYMENT', '2026-03-14 14:15:00', now(), now()),
        (v_sub1c_id, v_tenant_id, 'Collect repayment #3 - KES 88,333', 'Period 3 repayment for loan LN-2026-001. Contact investor for payment.', v_staff_id, v_owner_id, v_loan1_id, '2026-04-15', 'HIGH', 'OPEN', v_parent1_id, 'REPAYMENT', NULL, now(), now())
    ON CONFLICT DO NOTHING;

    -- Parent task for Loan 2
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, loan_id, priority, status, category, created_at, updated_at)
    VALUES (v_parent2_id, v_tenant_id, 'Manage loan LN-2026-002', 'Oversee all repayment collections for Amina Njeri loan', v_staff_id, v_owner_id, v_loan2_id, 'MEDIUM', 'OPEN', 'REPAYMENT', now(), now())
    ON CONFLICT DO NOTHING;

    -- Sub-tasks for Loan 2
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, loan_id, due_date, priority, status, parent_task_id, category, created_at, updated_at)
    VALUES
        (v_sub2a_id, v_tenant_id, 'Collect repayment #1 - KES 175,000', 'Period 1 repayment for loan LN-2026-002', v_staff_id, v_owner_id, v_loan2_id, '2026-03-01', 'HIGH', 'IN_PROGRESS', v_parent2_id, 'REPAYMENT', now(), now()),
        (v_sub2b_id, v_tenant_id, 'Collect repayment #2 - KES 175,000', 'Period 2 repayment for loan LN-2026-002', v_staff_id, v_owner_id, v_loan2_id, '2026-04-01', 'MEDIUM', 'OPEN', v_parent2_id, 'REPAYMENT', now(), now())
    ON CONFLICT DO NOTHING;

    -- Standalone document task
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, loan_id, due_date, priority, status, category, created_at, updated_at)
    VALUES (v_doc_task_id, v_tenant_id, 'Collect signed agreement for LN-2026-001', 'Get the investor to sign and return the loan agreement document', v_staff_id, v_owner_id, v_loan1_id, '2026-03-20', 'MEDIUM', 'OPEN', 'DOCUMENT', now(), now())
    ON CONFLICT DO NOTHING;

    -- Standalone custom task
    INSERT INTO tasks (id, tenant_id, title, description, assigned_to, assigned_by, due_date, priority, status, category, created_at, updated_at)
    VALUES (v_custom_task_id, v_tenant_id, 'Quarterly portfolio review', 'Review all active loans and update risk assessments', v_owner_id, v_owner_id, '2026-03-31', 'LOW', 'OPEN', 'CUSTOM', now(), now())
    ON CONFLICT DO NOTHING;

    -- =========================================================================
    -- TASK COMMENTS
    -- =========================================================================
    INSERT INTO task_comments (id, task_id, author_id, content, tenant_id, created_at, updated_at)
    VALUES
        (gen_random_uuid(), v_sub1c_id, v_staff_id, 'Tried calling the investor, went to voicemail. Will try again tomorrow.', v_tenant_id, now() - interval '2 days', now() - interval '2 days'),
        (gen_random_uuid(), v_sub1c_id, v_owner_id, 'Please follow up urgently, this is now overdue.', v_tenant_id, now() - interval '1 day', now() - interval '1 day'),
        (gen_random_uuid(), v_sub1c_id, v_staff_id, 'Spoke with investor. He confirmed payment will be sent via M-Pesa by end of week.', v_tenant_id, now() - interval '3 hours', now() - interval '3 hours'),
        (gen_random_uuid(), v_sub2a_id, v_staff_id, 'Investor prefers bank transfer for this amount. Sending invoice now.', v_tenant_id, now() - interval '1 day', now() - interval '1 day'),
        (gen_random_uuid(), v_parent1_id, v_owner_id, 'Good progress on this loan. Two of six payments received on time.', v_tenant_id, now() - interval '5 days', now() - interval '5 days'),
        (gen_random_uuid(), v_doc_task_id, v_staff_id, 'Agreement sent to investor via email. Awaiting signed copy.', v_tenant_id, now() - interval '3 days', now() - interval '3 days')
    ON CONFLICT DO NOTHING;

    -- =========================================================================
    -- TASK REMINDERS
    -- =========================================================================
    INSERT INTO task_reminders (id, task_id, user_id, scheduled_at, sent_at, channel, tenant_id, created_at, updated_at)
    VALUES
        -- Reminder for sub1c (due 2026-04-15, reminder 3 days before)
        (gen_random_uuid(), v_sub1c_id, v_staff_id, '2026-04-12 08:00:00+03', NULL, 'IN_APP', v_tenant_id, now(), now()),
        -- Reminder for sub2a (already past due)
        (gen_random_uuid(), v_sub2a_id, v_staff_id, '2026-02-26 08:00:00+03', '2026-02-26 08:05:00+03', 'IN_APP', v_tenant_id, now(), now()),
        -- Reminder for sub2b
        (gen_random_uuid(), v_sub2b_id, v_staff_id, '2026-03-29 08:00:00+03', NULL, 'IN_APP', v_tenant_id, now(), now()),
        -- Reminder for doc task
        (gen_random_uuid(), v_doc_task_id, v_staff_id, '2026-03-17 08:00:00+03', NULL, 'IN_APP', v_tenant_id, now(), now())
    ON CONFLICT DO NOTHING;

    RAISE NOTICE 'Seed data inserted successfully!';
    RAISE NOTICE 'Investors: %, %, %', v_inv1_id, v_inv2_id, v_inv3_id;
    RAISE NOTICE 'Loans: %, %', v_loan1_id, v_loan2_id;
    RAISE NOTICE 'Tasks: parent1=%, parent2=%', v_parent1_id, v_parent2_id;
END $$;
