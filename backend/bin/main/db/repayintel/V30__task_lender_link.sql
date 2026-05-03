-- Add a direct lender link on tasks. Loan-linked tasks already reach the lender transitively
-- (loan → lender), but some workflows need a lender-only task: e.g. "update payment instructions
-- for Jane" with no specific loan in scope.
--
-- ON DELETE SET NULL (not CASCADE like loan_id): lender deletes are user-initiated and rare,
-- and a manual task usually carries enough context in its title/description to remain useful
-- after the lender record is gone. The task is preserved; the link is dropped.
ALTER TABLE tasks
    ADD COLUMN lender_id UUID;

ALTER TABLE tasks
    ADD CONSTRAINT tasks_lender_id_fkey
        FOREIGN KEY (lender_id) REFERENCES lenders(id) ON DELETE SET NULL;

CREATE INDEX idx_tasks_lender_id ON tasks(lender_id) WHERE lender_id IS NOT NULL;
