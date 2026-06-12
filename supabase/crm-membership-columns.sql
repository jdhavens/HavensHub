-- Add Service Club membership fields to crm_customers (run in Supabase SQL Editor)
ALTER TABLE crm_customers
  ADD COLUMN IF NOT EXISTS membership_tier TEXT;

ALTER TABLE crm_customers
  ADD COLUMN IF NOT EXISTS effective_date DATE DEFAULT NULL;

COMMENT ON COLUMN crm_customers.membership_tier IS 'Service Club tier when enrolled (Essentials, Value, Max)';
COMMENT ON COLUMN crm_customers.effective_date IS 'Date membership became effective';

CREATE INDEX IF NOT EXISTS idx_crm_customers_membership_tier ON crm_customers(membership_tier) WHERE membership_tier IS NOT NULL;
