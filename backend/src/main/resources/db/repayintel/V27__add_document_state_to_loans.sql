-- Add document_state column to loans for agreement workflow tracking
ALTER TABLE loans ADD COLUMN document_state VARCHAR(30) NOT NULL DEFAULT 'NOT_REQUIRED';
