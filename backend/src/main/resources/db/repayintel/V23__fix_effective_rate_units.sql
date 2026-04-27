-- Effective rate was previously persisted as a fraction (e.g. 0.72 for 72%),
-- inconsistent with the rest of the codebase which stores rates as percent
-- (interest_rate, benchmark_rate). The activation path now writes percent;
-- this corrects any rows already persisted under the old contract.

UPDATE loans
SET effective_rate = effective_rate * 100
WHERE effective_rate IS NOT NULL;
