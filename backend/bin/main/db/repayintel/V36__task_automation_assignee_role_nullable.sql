-- V36: allow task_automation_rules.assignee_role to be NULL.
--
-- Role-delete cascade in PortfolioRoleService nulls this column when a referenced role is
-- removed (so the next scheduler tick doesn't try to look up a missing role and the Owner
-- can re-pick a role next time they edit the rule). Previously NOT NULL with a hardcoded
-- "Loan Officer" default, which leaked legacy role names into freshly seeded portfolios.

ALTER TABLE task_automation_rules
    ALTER COLUMN assignee_role DROP NOT NULL,
    ALTER COLUMN assignee_role DROP DEFAULT;
