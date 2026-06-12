/**
 * Upsert pricing-catalog.csv into crm_pricing_catalog (no duplicate-key errors).
 *
 * Prereqs:
 *   npm install   (uses @supabase/supabase-js, csv-parse, dotenv — already in project)
 *
 * Env (.env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Usage:
 *   1) python scripts/import-pricing-flat-file.py   (writes UTF-8 pricing-catalog.csv — do NOT use PowerShell >)
 *   2) node scripts/upsert-pricing-catalog.js
 *
 * Optional: run in SQL Editor first for a clean replace:
 *   TRUNCATE TABLE crm_pricing_catalog;
 */

require('dotenv').config({ path: '.env.local' });
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { createClient } = require('@supabase/supabase-js');

const CSV_PATH = path.join(__dirname, '..', 'pricing-catalog.csv');
const BATCH_SIZE = 300;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/**
 * PowerShell `python ... > file.csv` writes UTF-16 LE, which breaks CSV parsers.
 * This detects UTF-16 BOM / UTF-8 BOM and decodes correctly.
 */
function readCsvText(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    console.error('Note: CSV is UTF-16 (e.g. from PowerShell redirect). Re-export with: python scripts/import-pricing-flat-file.py');
    return buf.slice(2).toString('utf16le');
  }
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const out = Buffer.alloc(buf.length - 2);
    for (let i = 2, j = 0; i < buf.length; i += 2, j += 2) {
      out[j] = buf[i + 1];
      out[j + 1] = buf[i];
    }
    return out.toString('utf16le');
  }
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.slice(3).toString('utf8');
  }
  return buf.toString('utf8');
}

async function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`Missing ${CSV_PATH} — run: python scripts/import-pricing-flat-file.py`);
    process.exit(1);
  }

  const text = readCsvText(CSV_PATH);
  const rows = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  if (!rows.length) {
    console.error('CSV has no data rows.');
    process.exit(1);
  }

  const records = rows.map((r) => ({
    brand: String(r.brand ?? '').trim(),
    model_number: String(r.model_number ?? '').trim(),
    cost: Number(r.cost),
    price_list_name: String(r.price_list_name ?? '').trim(),
    start_date: String(r.start_date ?? '').trim().slice(0, 10),
  }));

  const bad = records.find(
    (x) =>
      !x.brand ||
      !x.model_number ||
      Number.isNaN(x.cost) ||
      !x.price_list_name ||
      !x.start_date
  );
  if (bad) {
    console.error('Invalid row:', bad);
    process.exit(1);
  }

  console.log(`Upserting ${records.length} rows in batches of ${BATCH_SIZE}...`);

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from('crm_pricing_catalog').upsert(batch, {
      onConflict: 'brand,model_number,price_list_name,start_date',
    });
    if (error) {
      console.error('Upsert error at offset', i, error);
      process.exit(1);
    }
    process.stdout.write(`  ... ${Math.min(i + BATCH_SIZE, records.length)} / ${records.length}\r`);
  }
  console.log(`\nDone. Upserted ${records.length} rows.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
