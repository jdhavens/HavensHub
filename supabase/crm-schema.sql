-- Havens Hub CRM Database Schema (3-Tier Normalized Structure)
-- Run this SQL in your Supabase SQL Editor
-- This creates: customers -> service_locations -> equipment_systems

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- TABLE 1: crm_customers (The Wallet)
-- ============================================================================
-- Note: Using 'crm_customers' to avoid conflict with existing 'customers' table
CREATE TABLE IF NOT EXISTS crm_customers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT DEFAULT NULL,
  club_member_status BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
  -- Note: Uniqueness is handled in application logic since phone can be NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_crm_customers_full_name ON crm_customers(full_name);
CREATE INDEX IF NOT EXISTS idx_crm_customers_phone ON crm_customers(phone);
CREATE INDEX IF NOT EXISTS idx_crm_customers_club_member_status ON crm_customers(club_member_status);

-- ============================================================================
-- TABLE 2: crm_service_locations (The Dirt)
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_service_locations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES crm_customers(id) ON DELETE CASCADE,
  street TEXT DEFAULT NULL,
  city TEXT DEFAULT NULL,
  state TEXT DEFAULT NULL,
  zip TEXT DEFAULT NULL,
  -- Service Club / service agreement — enrolled per address (not per customer)
  membership_tier TEXT DEFAULT NULL,
  effective_date DATE DEFAULT NULL,
  club_member_status BOOLEAN DEFAULT false NOT NULL,
  drop_date DATE DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
  -- Note: Duplicate prevention is handled in application logic since address fields can be NULL
);

-- If crm_service_locations was created before service-agreement columns existed, add them (idempotent)
ALTER TABLE crm_service_locations
  ADD COLUMN IF NOT EXISTS membership_tier TEXT DEFAULT NULL;
ALTER TABLE crm_service_locations
  ADD COLUMN IF NOT EXISTS effective_date DATE DEFAULT NULL;
ALTER TABLE crm_service_locations
  ADD COLUMN IF NOT EXISTS club_member_status BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE crm_service_locations
  ADD COLUMN IF NOT EXISTS drop_date DATE DEFAULT NULL;

COMMENT ON COLUMN crm_service_locations.membership_tier IS 'Service Club tier for this address (Essentials, Value, Max)';
COMMENT ON COLUMN crm_service_locations.effective_date IS 'Service agreement effective date for this location';
COMMENT ON COLUMN crm_service_locations.club_member_status IS 'True when a service agreement is active for this location';
COMMENT ON COLUMN crm_service_locations.drop_date IS 'Date removed from the service agreement plan; NULL while active or never enrolled';

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_customer_id ON crm_service_locations(customer_id);
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_city ON crm_service_locations(city);
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_zip ON crm_service_locations(zip);
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_full_address ON crm_service_locations(street, city, state, zip);
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_membership
  ON crm_service_locations(membership_tier)
  WHERE membership_tier IS NOT NULL;

-- ============================================================================
-- TABLE 3: crm_equipment_systems (The Box)
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_equipment_systems (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  location_id UUID NOT NULL REFERENCES crm_service_locations(id) ON DELETE CASCADE,
  equipment_type TEXT DEFAULT 'Unknown/Needs Inspection' NOT NULL,
  brand TEXT DEFAULT 'Unknown' NOT NULL,
  last_service_date DATE DEFAULT NULL,
  filter_size TEXT DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_crm_equipment_systems_location_id ON crm_equipment_systems(location_id);
CREATE INDEX IF NOT EXISTS idx_crm_equipment_systems_equipment_type ON crm_equipment_systems(equipment_type);
CREATE INDEX IF NOT EXISTS idx_crm_equipment_systems_brand ON crm_equipment_systems(brand);
CREATE INDEX IF NOT EXISTS idx_crm_equipment_systems_last_service_date ON crm_equipment_systems(last_service_date);

-- ============================================================================
-- TRIGGERS: Auto-update updated_at timestamps
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to all tables (drop first so this script is safe to re-run)
DROP TRIGGER IF EXISTS update_crm_customers_updated_at ON crm_customers;
CREATE TRIGGER update_crm_customers_updated_at
  BEFORE UPDATE ON crm_customers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_crm_service_locations_updated_at ON crm_service_locations;
CREATE TRIGGER update_crm_service_locations_updated_at
  BEFORE UPDATE ON crm_service_locations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_crm_equipment_systems_updated_at ON crm_equipment_systems;
CREATE TRIGGER update_crm_equipment_systems_updated_at
  BEFORE UPDATE ON crm_equipment_systems
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- Enable RLS on all tables
ALTER TABLE crm_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_service_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_equipment_systems ENABLE ROW LEVEL SECURITY;

-- Policy: Allow all operations for authenticated users
-- Adjust these policies based on your authentication requirements
-- (drop first so re-running this script does not duplicate policies)
DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_customers" ON crm_customers;
CREATE POLICY "Allow all operations for authenticated users on crm_customers"
  ON crm_customers
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_service_locations" ON crm_service_locations;
CREATE POLICY "Allow all operations for authenticated users on crm_service_locations"
  ON crm_service_locations
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_equipment_systems" ON crm_equipment_systems;
CREATE POLICY "Allow all operations for authenticated users on crm_equipment_systems"
  ON crm_equipment_systems
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Optional: For development, you can allow public access (NOT RECOMMENDED FOR PRODUCTION)
-- Uncomment these if you need public access during development:
-- CREATE POLICY "Allow all operations for public on customers"
--   ON customers
--   FOR ALL
--   USING (true)
--   WITH CHECK (true);
--
-- CREATE POLICY "Allow all operations for public on service_locations"
--   ON service_locations
--   FOR ALL
--   USING (true)
--   WITH CHECK (true);
--
-- CREATE POLICY "Allow all operations for public on equipment_systems"
--   ON equipment_systems
--   FOR ALL
--   USING (true)
--   WITH CHECK (true);

-- ============================================================================
-- COMMENTS: Document the schema
-- ============================================================================
COMMENT ON TABLE crm_customers IS 'The Wallet: Unique customers identified by name and phone';
COMMENT ON TABLE crm_service_locations IS 'The Dirt: Physical locations where service is performed, linked to customers; service agreements (Service Club) are enrolled per location';
COMMENT ON TABLE crm_equipment_systems IS 'The Box: HVAC equipment at each service location, linked to locations';
