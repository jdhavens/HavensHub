-- Fix Row Level Security (RLS) Policy for Public Access
-- Run this SQL in your Supabase SQL Editor if customers are not loading

-- Drop the existing authenticated-only policy
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON customers;

-- Create a public policy that allows all operations (for development)
-- WARNING: This allows public access. For production, implement proper authentication.
CREATE POLICY "Allow all operations for public"
  ON customers
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Verify the policy was created
SELECT * FROM pg_policies WHERE tablename = 'customers';
