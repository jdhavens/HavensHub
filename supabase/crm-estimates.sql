-- Estimates per appointment, built from crm_pricing_catalog line items
-- Run in Supabase SQL Editor after crm-schema.sql, crm-appointments.sql, and crm-pricing-catalog.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- crm_estimates
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_estimates (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  appointment_id UUID NOT NULL REFERENCES crm_appointments(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Estimate',
  status TEXT NOT NULL DEFAULT 'draft',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  CONSTRAINT crm_estimates_status_check CHECK (
    status IN ('draft', 'sent', 'accepted', 'declined')
  )
);

COMMENT ON TABLE crm_estimates IS 'Sales estimate scoped to one service appointment (address via appointment → location)';
COMMENT ON COLUMN crm_estimates.status IS 'draft | sent | accepted | declined';

CREATE INDEX IF NOT EXISTS idx_crm_estimates_appointment_id ON crm_estimates(appointment_id);
CREATE INDEX IF NOT EXISTS idx_crm_estimates_created_at ON crm_estimates(created_at DESC);

-- ============================================================================
-- crm_estimate_lines (catalog products + quantity; cost snapshotted from catalog)
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_estimate_lines (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  estimate_id UUID NOT NULL REFERENCES crm_estimates(id) ON DELETE CASCADE,
  catalog_id UUID REFERENCES crm_pricing_catalog(id) ON DELETE SET NULL,
  line_order INT NOT NULL DEFAULT 0,
  quantity NUMERIC(12, 4) NOT NULL DEFAULT 1,
  unit_cost NUMERIC(14, 4) NOT NULL,
  brand TEXT NOT NULL,
  model_number TEXT NOT NULL,
  price_list_name TEXT NOT NULL,
  start_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  CONSTRAINT crm_estimate_lines_quantity_positive CHECK (quantity > 0)
);

COMMENT ON COLUMN crm_estimate_lines.unit_cost IS 'Snapshot of catalog cost when line was added';
COMMENT ON COLUMN crm_estimate_lines.catalog_id IS 'Source catalog row; may be null if catalog row removed later';

CREATE INDEX IF NOT EXISTS idx_crm_estimate_lines_estimate_id ON crm_estimate_lines(estimate_id);
CREATE INDEX IF NOT EXISTS idx_crm_estimate_lines_catalog_id ON crm_estimate_lines(catalog_id);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_crm_estimates_updated_at ON crm_estimates;
CREATE TRIGGER update_crm_estimates_updated_at
  BEFORE UPDATE ON crm_estimates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_crm_estimate_lines_updated_at ON crm_estimate_lines;
CREATE TRIGGER update_crm_estimate_lines_updated_at
  BEFORE UPDATE ON crm_estimate_lines
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE crm_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_estimate_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_estimates" ON crm_estimates;
CREATE POLICY "Allow all operations for authenticated users on crm_estimates"
  ON crm_estimates FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_estimate_lines" ON crm_estimate_lines;
CREATE POLICY "Allow all operations for authenticated users on crm_estimate_lines"
  ON crm_estimate_lines FOR ALL USING (true) WITH CHECK (true);
