-- Appointments per service location (customer address)
-- Run in Supabase SQL Editor after crm-schema.sql
-- Service Club member fields are snapshotted from crm_service_locations at insert / when location_id changes.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- crm_appointments
-- ============================================================================
CREATE TABLE IF NOT EXISTS crm_appointments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  location_id UUID NOT NULL REFERENCES crm_service_locations(id) ON DELETE CASCADE,
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
  ends_at TIMESTAMP WITH TIME ZONE,
  title TEXT NOT NULL DEFAULT 'Service appointment',
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  job_type TEXT NOT NULL DEFAULT 'maintenance',
  -- Snapshot from crm_service_locations at booking time (see trigger)
  service_club_member BOOLEAN NOT NULL DEFAULT false,
  membership_tier_snapshot TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  CONSTRAINT crm_appointments_status_check CHECK (
    status IN ('scheduled', 'dispatched', 'in_progress', 'completed', 'canceled')
  ),
  CONSTRAINT crm_appointments_job_type_check CHECK (
    job_type IN ('emergency_repair', 'maintenance', 'estimate', 'installation')
  ),
  CONSTRAINT crm_appointments_time_order CHECK (
    ends_at IS NULL OR ends_at >= starts_at
  )
);

COMMENT ON TABLE crm_appointments IS 'Scheduled visits tied to a service location';
COMMENT ON COLUMN crm_appointments.status IS 'scheduled | dispatched | in_progress | completed | canceled';
COMMENT ON COLUMN crm_appointments.job_type IS 'emergency_repair | maintenance | estimate | installation';
COMMENT ON COLUMN crm_appointments.service_club_member IS 'True if this location was an active Service Club member when the appointment was created or moved to this address';
COMMENT ON COLUMN crm_appointments.membership_tier_snapshot IS 'membership_tier from the location at booking time (Essentials, Value, Max), if applicable';

CREATE INDEX IF NOT EXISTS idx_crm_appointments_location_id ON crm_appointments(location_id);
CREATE INDEX IF NOT EXISTS idx_crm_appointments_starts_at ON crm_appointments(starts_at);

CREATE OR REPLACE FUNCTION crm_appointments_sync_service_club_from_location()
RETURNS TRIGGER AS $$
BEGIN
  SELECT COALESCE(club_member_status, false), membership_tier
  INTO NEW.service_club_member, NEW.membership_tier_snapshot
  FROM crm_service_locations
  WHERE id = NEW.location_id;

  IF NOT FOUND THEN
    NEW.service_club_member := false;
    NEW.membership_tier_snapshot := NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS crm_appointments_sync_service_club ON crm_appointments;
CREATE TRIGGER crm_appointments_sync_service_club
  BEFORE INSERT OR UPDATE OF location_id ON crm_appointments
  FOR EACH ROW
  EXECUTE FUNCTION crm_appointments_sync_service_club_from_location();

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_crm_appointments_updated_at ON crm_appointments;
CREATE TRIGGER update_crm_appointments_updated_at
  BEFORE UPDATE ON crm_appointments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE crm_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for authenticated users on crm_appointments" ON crm_appointments;
CREATE POLICY "Allow all operations for authenticated users on crm_appointments"
  ON crm_appointments FOR ALL USING (true) WITH CHECK (true);
