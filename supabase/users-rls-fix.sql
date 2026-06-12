-- Fix Row Level Security (RLS) Policy for Users Table
-- Run this SQL in your Supabase SQL Editor if you need public access during development
-- WARNING: This allows public access. For production, implement proper authentication.

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
DROP POLICY IF EXISTS "Admins can view all users" ON public.users;
DROP POLICY IF EXISTS "Admins and managers can manage users" ON public.users;

-- Create a public policy that allows all operations (for development only)
CREATE POLICY "Allow all operations for public"
  ON public.users
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Verify the policy was created
SELECT * FROM pg_policies WHERE tablename = 'users';
