# Supabase Setup Guide

This guide will help you set up Supabase for your Havens Hub ERP application.

## Prerequisites

- A Supabase account (sign up at https://supabase.com)
- Node.js and npm installed

## Step 1: Create a Supabase Project

1. Go to https://app.supabase.com
2. Click "New Project"
3. Fill in your project details:
   - Name: `havens-hub-erp` (or your preferred name)
   - Database Password: Choose a strong password (save this!)
   - Region: Choose the closest region to your users
4. Click "Create new project"
5. Wait for the project to be set up (this takes a few minutes)

## Step 2: Get Your Supabase Credentials

1. In your Supabase project dashboard, go to **Settings** → **API**
2. Find the following values:
   - **Project URL** (under "Project URL")
   - **anon/public key** (under "Project API keys" → "anon public")

## Step 3: Set Up Environment Variables

1. Copy the `.env.local.example` file to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```

2. Open `.env.local` and fill in your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_project_url_here
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
   ```

   Example:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

## Step 4: Create the Database Schema

1. In your Supabase project dashboard, go to **SQL Editor**
2. Click "New query"
3. Copy and paste the contents of `supabase/schema.sql`
4. Click "Run" (or press Ctrl+Enter)
5. Verify the table was created by going to **Table Editor** → you should see a `customers` table

## Step 5: Seed Initial Data (Optional)

If you want to populate your database with the 40 mock customers:

1. In the **SQL Editor**, create a new query
2. Copy and paste the contents of `supabase/seed.sql`
3. Click "Run"
4. Verify the data was inserted by going to **Table Editor** → `customers` table

## Step 6: Configure Row Level Security (RLS)

The schema includes RLS policies. For development, you may want to allow public access temporarily:

1. Go to **Authentication** → **Policies**
2. Or run this SQL in the SQL Editor:
   ```sql
   -- Allow public access (for development only - NOT recommended for production)
   CREATE POLICY "Allow all operations for public"
     ON customers
     FOR ALL
     USING (true)
     WITH CHECK (true);
   ```

**⚠️ Important**: For production, you should implement proper authentication and restrict RLS policies based on user roles.

## Step 7: Test Your Setup

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Open http://localhost:3000
3. Check the browser console for any errors
4. The dashboard should load customers from Supabase

## Troubleshooting

### Error: "Missing Supabase environment variables"
- Make sure `.env.local` exists and contains both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Restart your development server after adding environment variables

### Error: "Failed to fetch customers"
- Check that your Supabase project is active
- Verify your API keys are correct
- Check the Supabase dashboard for any service issues
- Ensure RLS policies allow access (see Step 6)

### Error: "relation 'customers' does not exist"
- Make sure you ran the schema SQL (Step 4)
- Check the Table Editor to confirm the `customers` table exists

### Data not showing up
- Verify you seeded the data (Step 5)
- Check the Table Editor to see if customers exist
- Check browser console for API errors

## Next Steps

- Set up authentication (Supabase Auth) for production use
- Configure proper RLS policies based on user roles
- Consider adding indexes for better query performance
- Set up database backups
- Configure environment-specific settings (development, staging, production)

## API Endpoints

Your application now uses these API endpoints:

- `GET /api/customers` - Fetch all customers
- `GET /api/customers/[id]` - Fetch a single customer
- `POST /api/customers` - Create a new customer
- `PATCH /api/customers/[id]` - Update a customer
- `DELETE /api/customers/[id]` - Delete a customer
- `POST /api/customers/[id]/enroll` - Enroll a customer in a membership tier

## Database Schema

The `customers` table has the following structure:

- `id` (UUID, Primary Key)
- `name` (TEXT, Required)
- `area` (TEXT, Required) - Values: 'Crestwood', 'Louisville', 'Shelbyville'
- `equipment_age` (INTEGER, Required)
- `membership_tier` (TEXT, Optional) - Values: 'Essentials', 'Value', 'Max', or NULL
- `effective_date` (DATE, Optional) - Date when membership became effective
- `created_at` (TIMESTAMP) - Auto-generated
- `updated_at` (TIMESTAMP) - Auto-updated on changes
