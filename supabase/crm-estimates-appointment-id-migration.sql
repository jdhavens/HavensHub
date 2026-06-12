-- Fix: add crm_estimates.appointment_id and migrate from location_id if needed
-- Run in Supabase SQL Editor AFTER: crm-appointments.sql (and crm-appointments-status-job-type.sql if you use job_type)
--
-- Safe to run once; skips steps that already apply.

DO $$
DECLARE
  r RECORD;
  new_aid UUID;
  has_appt_col BOOLEAN;
  has_loc_col BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'crm_estimates' AND column_name = 'appointment_id'
  ) INTO has_appt_col;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'crm_estimates' AND column_name = 'location_id'
  ) INTO has_loc_col;

  -- 1) Always add appointment_id if the column is missing (even when location_id was never used)
  IF NOT has_appt_col THEN
    ALTER TABLE crm_estimates
      ADD COLUMN appointment_id UUID REFERENCES crm_appointments(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added crm_estimates.appointment_id';
  END IF;

  -- 2) Backfill from location_id when that column still exists
  IF has_loc_col THEN
    FOR r IN
      SELECT id, location_id, created_at
      FROM crm_estimates
      WHERE appointment_id IS NULL AND location_id IS NOT NULL
    LOOP
      new_aid := NULL;
      INSERT INTO crm_appointments (
        location_id,
        starts_at,
        title,
        status,
        job_type,
        service_club_member,
        membership_tier_snapshot
      )
      SELECT
        r.location_id,
        r.created_at,
        'Service visit (migrated for estimate)',
        'scheduled',
        'estimate',
        COALESCE(sl.club_member_status, false),
        sl.membership_tier
      FROM crm_service_locations sl
      WHERE sl.id = r.location_id
      RETURNING id INTO new_aid;

      IF new_aid IS NULL THEN
        RAISE EXCEPTION 'Location % missing for estimate %', r.location_id, r.id;
      END IF;

      UPDATE crm_estimates SET appointment_id = new_aid WHERE id = r.id;
    END LOOP;

    -- Drop legacy column after backfill
    IF EXISTS (
      SELECT 1 FROM crm_estimates WHERE appointment_id IS NULL
    ) THEN
      RAISE EXCEPTION 'crm_estimates still has rows with NULL appointment_id; fix data then re-run.';
    END IF;

    ALTER TABLE crm_estimates ALTER COLUMN appointment_id SET NOT NULL;

    ALTER TABLE crm_estimates DROP COLUMN location_id;
    DROP INDEX IF EXISTS idx_crm_estimates_location_id;
    RAISE NOTICE 'Dropped crm_estimates.location_id';
  ELSE
    -- No location_id: just ensure NOT NULL if every row has appointment_id
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'crm_estimates' AND column_name = 'appointment_id'
    ) AND NOT EXISTS (SELECT 1 FROM crm_estimates WHERE appointment_id IS NULL) THEN
      ALTER TABLE crm_estimates ALTER COLUMN appointment_id SET NOT NULL;
    END IF;
  END IF;

  CREATE INDEX IF NOT EXISTS idx_crm_estimates_appointment_id ON crm_estimates(appointment_id);

  RAISE NOTICE 'crm_estimates appointment_id migration finished.';
END $$;
