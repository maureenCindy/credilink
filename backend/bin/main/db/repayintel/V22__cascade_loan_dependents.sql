-- When a loan is deleted (only allowed for DRAFT or CLOSED-CANCELLED in the service layer),
-- its dependent rows should go with it. Today only repayment_schedules, loan_documents, and
-- loan_approvals cascade; tasks, payments, and loan_movements block the delete with a FK
-- violation.
--
-- Rationale: tasks linked to a loan are auto-generated artifacts (document collection,
-- repayment reminders) — orphaning them as loan_id = NULL leaves ghost work items in users'
-- queues. payments and loan_movements only exist in the context of their loan, so cascade
-- is the only sensible behaviour. payment_allocations transitively cascade via payments.
-- The parent DELETE is already audit-logged.

ALTER TABLE tasks
    DROP CONSTRAINT tasks_loan_id_fkey,
    ADD CONSTRAINT tasks_loan_id_fkey
        FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE;

ALTER TABLE payments
    DROP CONSTRAINT payments_loan_id_fkey,
    ADD CONSTRAINT payments_loan_id_fkey
        FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE;

ALTER TABLE loan_movements
    DROP CONSTRAINT loan_movements_loan_id_fkey,
    ADD CONSTRAINT loan_movements_loan_id_fkey
        FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE;
