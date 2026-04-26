-- The legacy interest_model column is no longer set for product-engine loans
-- (which use interest_model_snapshot JSONB instead). Make it nullable.

ALTER TABLE loans ALTER COLUMN interest_model DROP NOT NULL;
