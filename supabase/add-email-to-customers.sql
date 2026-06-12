-- Add email column to crm_customers table
-- Run this SQL in your Supabase SQL Editor

ALTER TABLE crm_customers 
ADD COLUMN IF NOT EXISTS email TEXT DEFAULT NULL;

-- Add index for email searches
CREATE INDEX IF NOT EXISTS idx_crm_customers_email ON crm_customers(email);

-- Add comment
COMMENT ON COLUMN crm_customers.email IS 'Customer email address';
