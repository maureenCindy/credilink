-- Convert single-value preference columns to comma-separated TEXT for multi-select support

ALTER TABLE investors
    ALTER COLUMN preferred_currency TYPE TEXT,
    ALTER COLUMN preferred_channel TYPE TEXT;

ALTER TABLE investors RENAME COLUMN preferred_currency TO preferred_currencies;
ALTER TABLE investors RENAME COLUMN preferred_channel TO preferred_channels;
