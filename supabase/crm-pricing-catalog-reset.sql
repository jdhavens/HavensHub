-- Clear all rows before a full replace import.
-- Run in Supabase SQL Editor when you want an empty table.

TRUNCATE TABLE crm_pricing_catalog;

-- If TRUNCATE fails due to foreign keys referencing this table, use instead:
-- DELETE FROM crm_pricing_catalog;

-- Tip: duplicate key errors on CSV import usually mean (1) rows already in the table, or
-- (2) duplicate lines in the CSV. Use:
--   python scripts/import-pricing-flat-file.py > pricing-catalog.csv
--   node scripts/upsert-pricing-catalog.js
-- Upsert updates existing rows on the same (brand, model_number, price_list_name, start_date).
