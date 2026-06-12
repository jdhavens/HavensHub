# Havens Hub CRM Database Migration Guide

This guide will help you migrate your CSV data into the 3-tier normalized Supabase database structure.

## Overview

The migration creates three related tables:
1. **customers** (The Wallet) - Unique customers identified by name and phone
2. **service_locations** (The Dirt) - Physical locations where service is performed
3. **equipment_systems** (The Box) - HVAC equipment at each location

## Prerequisites

1. **Supabase Project**: You need an active Supabase project
2. **CSV File**: Place `Havens_Segmented_Addresses.csv` in the project root directory
3. **Environment Variables**: Configure your Supabase credentials

## Step 1: Create the Database Schema

1. Open your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Open the file `supabase/crm-schema.sql`
4. Copy and paste the entire SQL script into the SQL Editor
5. Click **Run** to execute the schema creation

This will create:
- Three tables with proper relationships
- Indexes for performance
- Triggers for auto-updating timestamps
- Row Level Security (RLS) policies

## Step 2: Configure Environment Variables

The seeding script needs your Supabase credentials. You can set them in one of two ways:

### Option A: Using `.env.local` (Recommended)

Your `.env.local` file should already have these variables. Verify they are set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**Important**: The seeding script requires the `SUPABASE_SERVICE_ROLE_KEY` (not the anon key) because it needs admin privileges to insert data.

### Option B: Using Environment Variables Directly

You can also set them as environment variables before running the script:

**Windows (PowerShell):**
```powershell
$env:NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="your_service_role_key_here"
```

**Windows (CMD):**
```cmd
set NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**macOS/Linux:**
```bash
export NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="your_service_role_key_here"
```

## Step 3: Prepare Your CSV File

1. Ensure your CSV file is named exactly: `Havens_Segmented_Addresses.csv`
2. Place it in the project root directory (same level as `package.json`)
3. Verify the CSV has these columns:
   - `Clean Name`
   - `Clean Phone`
   - `Street`
   - `City`
   - `State`
   - `Zip`

## Step 4: Install Dependencies

The seeding script requires the `csv-parse` package:

```bash
npm install csv-parse dotenv --save-dev
```

## Step 5: Run the Migration Script

Execute the seeding script:

```bash
node supabase/seed-crm.js
```

The script will:
1. ✅ Read and parse the CSV file
2. ✅ Normalize data (group by customer, then by location)
3. ✅ Insert customers (with deduplication)
4. ✅ Insert service locations (linked to customers)
5. ✅ Insert default equipment records (one per location)

## Expected Output

You should see output like:

```
🚀 Starting Havens Hub CRM Database Migration

============================================================
✅ Successfully read 150 records from CSV
✅ Normalized data: 45 unique customers

📦 Inserting customers...
   Progress: 45/45 customers
✅ Successfully inserted/updated 45 customers

📦 Inserting service locations...
   Progress: 150/150 locations
✅ Successfully inserted/updated 150 service locations

📦 Inserting equipment systems...
   Progress: 150/150 equipment systems
✅ Successfully inserted 150 equipment systems

============================================================
✅ Migration Complete!
============================================================
📊 Summary:
   Customers: 45
   Service Locations: 150
   Equipment Systems: 150
============================================================
```

## How It Works

### Data Normalization Logic

1. **Customers**: Grouped by `Clean Name` + `Clean Phone` combination
   - If the same name+phone appears multiple times, it's treated as one customer
   - Uses `UPSERT` to handle duplicates gracefully

2. **Service Locations**: Grouped by full address (`Street`, `City`, `State`, `Zip`) per customer
   - Each unique address per customer becomes one location record
   - Linked to customer via `customer_id` foreign key

3. **Equipment Systems**: One default record per location
   - Equipment type: `"Unknown/Needs Inspection"`
   - Brand: `"Unknown"`
   - Field techs can update these when they visit

### Batch Processing

The script processes records in batches of 100 for optimal performance and to avoid overwhelming the database.

## Troubleshooting

### Error: "CSV file not found"
- Ensure `Havens_Segmented_Addresses.csv` is in the project root directory
- Check the file name matches exactly (case-sensitive)

### Error: "Missing required environment variables"
- Verify your `.env.local` file exists and contains both variables
- Check that variable names match exactly: `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`

### Error: "permission denied" or RLS policy errors
- The script uses the service role key, which bypasses RLS
- If you still get errors, check that your RLS policies allow the operations
- You may need to temporarily disable RLS or adjust policies in the schema

### Error: "duplicate key value violates unique constraint"
- This is normal! The script uses `UPSERT` to handle duplicates
- If you see this error, it might indicate a constraint issue - check your schema

### Records are being skipped
- The script skips records with missing `Clean Name`, `Clean Phone`, or address fields
- Check the console output for warnings about skipped records

## Verification

After migration, verify the data in Supabase:

1. Go to **Table Editor** in your Supabase dashboard
2. Check the `customers` table - you should see unique customers
3. Check the `service_locations` table - each location should have a `customer_id`
4. Check the `equipment_systems` table - each location should have at least one equipment record

## Next Steps

After successful migration:
1. Update your application code to use the new normalized structure
2. Create API routes to query customers with their locations and equipment
3. Update your frontend components to display the hierarchical data

## Optional: Appointments (per location)

If you use the appointments feature, run **`supabase/crm-appointments.sql`** in the SQL Editor after `crm-schema.sql`.  
This creates `crm_appointments` with Service Club fields copied from each service location at booking time.

If you already ran an older `crm-appointments.sql` (without `job_type` / new statuses), run **`supabase/crm-appointments-status-job-type.sql`** once to add job types and the scheduled → dispatched → … status workflow.

## Optional: Estimates (per appointment)

Run **`supabase/crm-pricing-catalog.sql`** (if not already), then **`supabase/crm-appointments.sql`**, then **`supabase/crm-estimates.sql`**.  
Estimates are linked to **`crm_appointments`**, not directly to locations.

If you already had **`crm_estimates`** with a `location_id` column, run **`supabase/crm-estimates-migrate-location-to-appointment.sql`** once to backfill appointments and switch the foreign key.

## Files Created

- `supabase/crm-schema.sql` - Database schema definition
- `supabase/seed-crm.js` - Node.js seeding script
- `supabase/CRM_MIGRATION_README.md` - This guide
