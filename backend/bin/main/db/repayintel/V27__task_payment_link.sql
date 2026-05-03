-- Allow linking a task to a specific payment (separate from the existing loanId link).
-- Both fields remain optional; a task can target a loan, a payment, both (the payment's loan),
-- or neither (free-floating ad-hoc task).

ALTER TABLE tasks ADD COLUMN payment_id UUID REFERENCES payments(id) ON DELETE SET NULL;
CREATE INDEX idx_tasks_payment ON tasks(payment_id);
