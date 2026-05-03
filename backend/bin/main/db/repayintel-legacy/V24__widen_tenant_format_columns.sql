-- Widen format columns to accommodate full display labels
ALTER TABLE tenants ALTER COLUMN number_format TYPE VARCHAR(50);
ALTER TABLE tenants ALTER COLUMN date_format TYPE VARCHAR(50);
