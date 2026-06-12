-- Havens Hub — HVAC pricing flat file (e.g. "Pricing Flat File for HAVENS HEATING AND COOLING.xlsx")
-- Columns match the spreadsheet: Brand, Model Number, Cost, Price List Name, Start Date
-- Run in Supabase SQL Editor (uuid-ossp should already exist if crm-schema.sql was applied)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- TABLE: crm_pricing_catalog
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_pricing_catalog (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  brand TEXT NOT NULL,
  model_number TEXT NOT NULL,
  cost NUMERIC(14, 4) NOT NULL,
  price_list_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  CONSTRAINT crm_pricing_catalog_natural_unique UNIQUE (brand, model_number, price_list_name, start_date)
);

COMMENT ON TABLE crm_pricing_catalog IS 'Vendor/model cost rows from flat-file pricing imports (e.g. Trane price lists)';
COMMENT ON COLUMN crm_pricing_catalog.brand IS 'Equipment manufacturer (e.g. Trane)';
COMMENT ON COLUMN crm_pricing_catalog.model_number IS 'Manufacturer model or SKU';
COMMENT ON COLUMN crm_pricing_catalog.cost IS 'Cost from the price list';
COMMENT ON COLUMN crm_pricing_catalog.price_list_name IS 'Named price list / tier (e.g. 2025 MKT GRP 6 - TIER 2)';
COMMENT ON COLUMN crm_pricing_catalog.start_date IS 'Effective start date for this list row';

CREATE INDEX IF NOT EXISTS idx_crm_pricing_catalog_brand ON crm_pricing_catalog(brand);
CREATE INDEX IF NOT EXISTS idx_crm_pricing_catalog_model_number ON crm_pricing_catalog(model_number);
CREATE INDEX IF NOT EXISTS idx_crm_pricing_catalog_price_list_name ON crm_pricing_catalog(price_list_name);
CREATE INDEX IF NOT EXISTS idx_crm_pricing_catalog_start_date ON crm_pricing_catalog(start_date);

-- Same helper as crm-schema.sql (safe to run if already defined)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_crm_pricing_catalog_updated_at ON crm_pricing_catalog;
CREATE TRIGGER update_crm_pricing_catalog_updated_at
  BEFORE UPDATE ON crm_pricing_catalog
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE crm_pricing_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_pricing_catalog" ON crm_pricing_catalog;
CREATE POLICY "Allow all operations for authenticated users on crm_pricing_catalog"
  ON crm_pricing_catalog
  FOR ALL
  USING (true)
  WITH CHECK (true);
