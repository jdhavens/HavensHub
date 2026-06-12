/**
 * Havens Hub CRM Database Seeding Script
 * 
 * This script reads the Havens_Segmented_Addresses.csv file and migrates it
 * into the 3-tier normalized database structure:
 * 1. customers (grouped by Clean Name + Clean Phone)
 * 2. service_locations (grouped by full address per customer)
 * 3. equipment_systems (one default record per location)
 * 
 * Usage:
 *   1. Set environment variables:
 *      export SUPABASE_URL="your_supabase_project_url"
 *      export SUPABASE_SERVICE_ROLE_KEY="your_service_role_key"
 *   2. Place Havens_Segmented_Addresses.csv in the project root
 *   3. Run: node supabase/seed-crm.js
 */

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

// Configuration
const CSV_FILE_PATH = path.join(__dirname, '..', 'Havens_Segmented_Addresses.csv');
const BATCH_SIZE = 100; // Process records in batches for better performance

// Validate environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('❌ Error: Missing required environment variables');
  console.error('Please set:');
  console.error('  - NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL');
  console.error('  - SUPABASE_SERVICE_ROLE_KEY');
  console.error('\nYou can set these in your .env.local file or as environment variables.');
  process.exit(1);
}

// Initialize Supabase client with service role key (admin access)
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/**
 * Read and parse CSV file
 */
function readCSV() {
  try {
    if (!fs.existsSync(CSV_FILE_PATH)) {
      throw new Error(`CSV file not found at: ${CSV_FILE_PATH}`);
    }
    
    const fileContent = fs.readFileSync(CSV_FILE_PATH, 'utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
    
    console.log(`✅ Successfully read ${records.length} records from CSV`);
    return records;
  } catch (error) {
    console.error('❌ Error reading CSV file:', error.message);
    process.exit(1);
  }
}

/**
 * Normalize and group data by customer and location
 */
function normalizeData(records) {
  const customerMap = new Map(); // Key: "name|phone" (or just "name" if no phone), Value: { customerId: null, locations: [] }
  
  for (const record of records) {
    const cleanName = (record['Clean Name'] || '').trim();
    const cleanPhone = (record['Clean Phone'] || '').trim() || null; // Allow null/empty phone
    const street = (record['Street'] || '').trim() || null;
    const city = (record['City'] || '').trim() || null;
    const state = (record['State'] || '').trim() || null;
    const zip = (record['Zip'] || '').trim() || null;
    
    // Only require name - phone and address are optional
    if (!cleanName) {
      console.warn(`⚠️  Skipping record with missing name:`, record);
      continue;
    }
    
    // Create customer key (use name + phone if available, otherwise just name)
    const customerKey = cleanPhone ? `${cleanName}|${cleanPhone}` : `${cleanName}|`;
    
    // Initialize customer if not exists
    if (!customerMap.has(customerKey)) {
      customerMap.set(customerKey, {
        fullName: cleanName,
        phone: cleanPhone || null, // Use null for database
        customerId: null, // Will be set after insertion
        locations: new Map(), // Key: "street|city|state|zip", Value: locationId
      });
    }
    
    // Add location to customer (using Map to avoid duplicates)
    // Create location even if address fields are empty
    const customer = customerMap.get(customerKey);
    const locationKey = `${street || ''}|${city || ''}|${state || ''}|${zip || ''}`;
    
    if (!customer.locations.has(locationKey)) {
      customer.locations.set(locationKey, {
        street: street || null,
        city: city || null,
        state: state || null,
        zip: zip || null,
        locationId: null, // Will be set after insertion
      });
    }
  }
  
  console.log(`✅ Normalized data: ${customerMap.size} unique customers`);
  
  // Convert Maps to arrays for easier processing
  const customers = Array.from(customerMap.values()).map(customer => ({
    fullName: customer.fullName,
    phone: customer.phone,
    customerId: customer.customerId,
    locations: Array.from(customer.locations.values()),
  }));
  
  return customers;
}

/**
 * Insert customers into database
 */
async function insertCustomers(customers) {
  console.log('\n📦 Inserting customers...');
  
  const customerData = customers.map(c => ({
    full_name: c.fullName,
    phone: c.phone || null, // Use null instead of empty string for database
    club_member_status: false, // Default to false
  }));
  
  // Insert in batches
  let insertedCount = 0;
  for (let i = 0; i < customerData.length; i += BATCH_SIZE) {
    const batch = customerData.slice(i, i + BATCH_SIZE);
    
    // Insert customers - handle duplicates gracefully
    // The Map structure prevents most duplicates, but we'll catch any that slip through
    const { data, error } = await supabase
      .from('crm_customers')
      .insert(batch)
      .select('id, full_name, phone');
    
    if (error) {
      // If it's a duplicate key error, try to fetch existing records instead
      if (error.code === '23505' || error.message.includes('duplicate')) {
        console.warn(`⚠️  Duplicate customers detected in batch ${i / BATCH_SIZE + 1}, fetching existing...`);
        // Fetch existing customers by name and phone
        const names = batch.map(c => c.full_name);
        const { data: existingData } = await supabase
          .from('crm_customers')
          .select('id, full_name, phone')
          .in('full_name', names);
        
        if (existingData) {
          // Map existing customer IDs
          for (const inserted of existingData) {
            const customer = customers.find(
              c => c.fullName === inserted.full_name && (c.phone || '') === (inserted.phone || '')
            );
            if (customer) {
              customer.customerId = inserted.id;
            }
          }
          insertedCount += existingData.length;
          continue;
        }
      }
      console.error(`❌ Error inserting customer batch ${i / BATCH_SIZE + 1}:`, error);
      throw error;
    }
    
    // Map inserted customer IDs back to our customer objects
    if (data) {
      for (const inserted of data) {
        const customer = customers.find(
          c => c.fullName === inserted.full_name && (c.phone || '') === (inserted.phone || '')
        );
        if (customer) {
          customer.customerId = inserted.id;
        }
      }
      insertedCount += data.length;
    }
    
    process.stdout.write(`\r   Progress: ${Math.min(insertedCount, customerData.length)}/${customerData.length} customers`);
  }
  
  console.log(`\n✅ Successfully inserted/updated ${insertedCount} customers`);
  return customers;
}

/**
 * Insert service locations into database
 */
async function insertLocations(customers) {
  console.log('\n📦 Inserting service locations...');
  
  let totalLocations = 0;
  let insertedCount = 0;
  
  // Collect all locations with their customer IDs
  const locationData = [];
  for (const customer of customers) {
    if (!customer.customerId) {
      console.warn(`⚠️  Skipping locations for customer without ID: ${customer.fullName}`);
      continue;
    }
    
    for (const location of customer.locations) {
      locationData.push({
        customer_id: customer.customerId,
        street: location.street || null,
        city: location.city || null,
        state: location.state || null,
        zip: location.zip || null,
        locationId: location.locationId, // Will be set after insertion
      });
      totalLocations++;
    }
  }
  
  // Insert in batches
  for (let i = 0; i < locationData.length; i += BATCH_SIZE) {
    const batch = locationData.slice(i, i + BATCH_SIZE);
    
    const batchForInsert = batch.map(loc => ({
      customer_id: loc.customer_id,
      street: loc.street || null,
      city: loc.city || null,
      state: loc.state || null,
      zip: loc.zip || null,
    }));
    
    // Insert locations - duplicates are handled by the Map structure in normalizeData
    const { data, error } = await supabase
      .from('crm_service_locations')
      .insert(batchForInsert)
      .select('id, customer_id, street, city, state, zip');
    
    if (error) {
      // If it's a duplicate key error, try to fetch existing records instead
      if (error.code === '23505' || error.message.includes('duplicate')) {
        console.warn(`⚠️  Duplicate locations detected in batch ${i / BATCH_SIZE + 1}, fetching existing...`);
        const customerIds = [...new Set(batchForInsert.map(loc => loc.customer_id))];
        const { data: existingData } = await supabase
          .from('crm_service_locations')
          .select('id, customer_id, street, city, state, zip')
          .in('customer_id', customerIds);
        
        if (existingData) {
          // Map existing location IDs
          for (const inserted of existingData) {
            const location = locationData.find(
              loc =>
                loc.customer_id === inserted.customer_id &&
                (loc.street || '') === (inserted.street || '') &&
                (loc.city || '') === (inserted.city || '') &&
                (loc.state || '') === (inserted.state || '') &&
                (loc.zip || '') === (inserted.zip || '')
            );
            if (location) {
              location.locationId = inserted.id;
            }
          }
          insertedCount += existingData.length;
          continue;
        }
      }
      console.error(`❌ Error inserting location batch ${i / BATCH_SIZE + 1}:`, error);
      throw error;
    }
    
    // Map inserted location IDs back (handle NULL values in comparison)
    if (data) {
      for (const inserted of data) {
        const location = locationData.find(
          loc =>
            loc.customer_id === inserted.customer_id &&
            (loc.street || '') === (inserted.street || '') &&
            (loc.city || '') === (inserted.city || '') &&
            (loc.state || '') === (inserted.state || '') &&
            (loc.zip || '') === (inserted.zip || '')
        );
        if (location) {
          location.locationId = inserted.id;
        }
      }
      insertedCount += data.length;
    }
    
    process.stdout.write(`\r   Progress: ${insertedCount}/${totalLocations} locations`);
  }
  
  console.log(`\n✅ Successfully inserted/updated ${insertedCount} service locations`);
  return locationData;
}

/**
 * Insert default equipment systems for each location
 */
async function insertEquipment(locations) {
  console.log('\n📦 Inserting equipment systems...');
  
  const equipmentData = locations
    .filter(loc => loc.locationId) // Only locations that were successfully inserted
    .map(loc => ({
      location_id: loc.locationId,
      equipment_type: 'Unknown/Needs Inspection',
      brand: 'Unknown',
      last_service_date: null,
      filter_size: null,
    }));
  
  if (equipmentData.length === 0) {
    console.log('⚠️  No locations to create equipment for');
    return 0;
  }
  
  // Insert in batches
  let insertedCount = 0;
  for (let i = 0; i < equipmentData.length; i += BATCH_SIZE) {
    const batch = equipmentData.slice(i, i + BATCH_SIZE);
    
    const { data, error } = await supabase
      .from('crm_equipment_systems')
      .insert(batch)
      .select('id');
    
    if (error) {
      console.error(`❌ Error inserting equipment batch ${i / BATCH_SIZE + 1}:`, error);
      throw error;
    }
    
    if (data) {
      insertedCount += data.length;
    }
    
    process.stdout.write(`\r   Progress: ${insertedCount}/${equipmentData.length} equipment systems`);
  }
  
  console.log(`\n✅ Successfully inserted ${insertedCount} equipment systems`);
  return insertedCount;
}

/**
 * Main execution function
 */
async function main() {
  console.log('🚀 Starting Havens Hub CRM Database Migration\n');
  console.log('=' .repeat(60));
  
  try {
    // Step 1: Read CSV
    const records = readCSV();
    
    // Step 2: Normalize data
    const customers = normalizeData(records);
    
    // Step 3: Insert customers
    const customersWithIds = await insertCustomers(customers);
    
    // Step 4: Insert locations
    const locations = await insertLocations(customersWithIds);
    
    // Step 5: Insert equipment
    const equipmentCount = await insertEquipment(locations);
    
    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ Migration Complete!');
    console.log('='.repeat(60));
    console.log(`📊 Summary:`);
    console.log(`   Customers: ${customersWithIds.length}`);
    console.log(`   Service Locations: ${locations.length}`);
    console.log(`   Equipment Systems: ${equipmentCount}`);
    console.log('='.repeat(60));
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run the migration
main();
