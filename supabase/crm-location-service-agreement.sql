-- Service Club / service agreement fields per service location (not per customer).
--
-- Included in supabase/crm-schema.sql (CREATE TABLE + idempotent ALTERs + index).
-- Use this file alone if you only need to patch an existing database that was
-- created from an older schema without these columns.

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

CREATE INDEX IF NOT EXISTS idx_crm_service_locations_membership
  ON crm_service_locations(membership_tier)
  WHERE membership_tier IS NOT NULL;
