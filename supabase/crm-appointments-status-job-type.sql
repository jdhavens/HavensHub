-- Migration: appointment status workflow + job_type
-- Run once in Supabase SQL Editor if you already have crm_appointments from an older script.

-- 1) Drop old status constraint so we can normalize values
ALTER TABLE crm_appointments DROP CONSTRAINT IF EXISTS crm_appointments_status_check;

-- 2) Map legacy statuses (American spelling + no_show)
UPDATE crm_appointments SET status = 'canceled' WHERE status IN ('cancelled', 'no_show');

-- 3) New status check
ALTER TABLE crm_appointments ADD CONSTRAINT crm_appointments_status_check CHECK (
  status IN ('scheduled', 'dispatched', 'in_progress', 'completed', 'canceled')
);

-- 4) Job type column + check
ALTER TABLE crm_appointments ADD COLUMN IF NOT EXISTS job_type TEXT NOT NULL DEFAULT 'maintenance';

UPDATE crm_appointments SET job_type = 'maintenance' WHERE job_type IS NULL OR btrim(job_type) = '';

ALTER TABLE crm_appointments DROP CONSTRAINT IF EXISTS crm_appointments_job_type_check;
ALTER TABLE crm_appointments ADD CONSTRAINT crm_appointments_job_type_check CHECK (
  job_type IN ('emergency_repair', 'maintenance', 'estimate', 'installation')
);

COMMENT ON COLUMN crm_appointments.status IS 'scheduled | dispatched | in_progress | completed | canceled';
COMMENT ON COLUMN crm_appointments.job_type IS 'emergency_repair | maintenance | estimate | installation';
