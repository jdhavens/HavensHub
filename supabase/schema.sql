-- Havens Hub ERP Database Schema
-- Run this SQL in your Supabase SQL Editor

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL CHECK (area IN ('Crestwood', 'Louisville', 'Shelbyville')),
  equipment_age INTEGER NOT NULL,
  membership_tier TEXT CHECK (membership_tier IN ('Essentials', 'Value', 'Max')) DEFAULT NULL,
  effective_date DATE DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on membership_tier for faster queries
CREATE INDEX IF NOT EXISTS idx_customers_membership_tier ON customers(membership_tier);

-- Create index on area for faster queries
CREATE INDEX IF NOT EXISTS idx_customers_area ON customers(area);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS)
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (adjust based on your auth requirements)
-- For now, allowing all operations. You should restrict this based on your authentication setup.
CREATE POLICY "Allow all operations for authenticated users"
  ON customers
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Optional: If you want to allow public access during development (NOT RECOMMENDED FOR PRODUCTION)
-- CREATE POLICY "Allow all operations for public"
--   ON customers
--   FOR ALL
--   USING (true)
--   WITH CHECK (true);
