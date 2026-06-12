-- ============================================================================
-- SQL Queries to Debug State Filter Issue
-- ============================================================================

-- 1. Check all unique state values in the database (exact values)
SELECT DISTINCT 
  state,
  COUNT(*) as location_count,
  COUNT(DISTINCT customer_id) as customer_count
FROM crm_service_locations
WHERE state IS NOT NULL
GROUP BY state
ORDER BY state;

-- 2. Check specifically for "KY" variations (case-insensitive)
SELECT 
  state,
  COUNT(*) as count,
  COUNT(DISTINCT customer_id) as customer_count
FROM crm_service_locations
WHERE LOWER(TRIM(state)) LIKE '%ky%'
GROUP BY state
ORDER BY state;

-- 3. Check for "KY" exactly (case-sensitive)
SELECT 
  id,
  customer_id,
  city,
  state,
  zip
FROM crm_service_locations
WHERE state = 'KY'
ORDER BY city;

-- 4. Check for "KY" case-insensitive
SELECT 
  id,
  customer_id,
  city,
  state,
  zip
FROM crm_service_locations
WHERE LOWER(TRIM(state)) = 'ky'
ORDER BY city;

-- 5. Check all locations with their states (to see exact formatting)
SELECT 
  id,
  customer_id,
  city,
  state,
  LENGTH(state) as state_length,
  TRIM(state) as state_trimmed,
  LOWER(TRIM(state)) as state_lower_trimmed,
  zip
FROM crm_service_locations
WHERE state IS NOT NULL
ORDER BY state, city
LIMIT 50;

-- 6. Count customers with locations in each state
SELECT 
  l.state,
  COUNT(DISTINCT l.customer_id) as customer_count,
  COUNT(l.id) as location_count
FROM crm_service_locations l
WHERE l.state IS NOT NULL
GROUP BY l.state
ORDER BY customer_count DESC;

-- 7. Check if there are any customers with KY state
SELECT 
  c.id,
  c.full_name,
  c.phone,
  c.email,
  l.city,
  l.state,
  l.zip
FROM crm_customers c
INNER JOIN crm_service_locations l ON c.id = l.customer_id
WHERE LOWER(TRIM(l.state)) = 'ky'
ORDER BY c.full_name;

-- 8. Check for common state variations (KY, Kentucky, etc.)
SELECT 
  CASE 
    WHEN LOWER(TRIM(state)) LIKE '%ky%' OR LOWER(TRIM(state)) LIKE '%kentucky%' THEN 'KY-related'
    ELSE 'Other'
  END as state_category,
  state,
  COUNT(*) as count
FROM crm_service_locations
WHERE state IS NOT NULL
GROUP BY state_category, state
ORDER BY state_category, state;

-- 9. Check for whitespace issues in state values
SELECT 
  state,
  LENGTH(state) as length,
  LENGTH(TRIM(state)) as trimmed_length,
  state != TRIM(state) as has_whitespace,
  COUNT(*) as count
FROM crm_service_locations
WHERE state IS NOT NULL
GROUP BY state, LENGTH(state), LENGTH(TRIM(state))
HAVING state != TRIM(state) OR LENGTH(state) != LENGTH(TRIM(state))
ORDER BY count DESC;

-- 10. Test the exact query the API would run (filter by state = 'KY')
SELECT 
  customer_id,
  city,
  state
FROM crm_service_locations
WHERE state IS NOT NULL
  AND LOWER(state) = LOWER('KY')
LIMIT 20;

-- 11. Test with ilike (case-insensitive)
SELECT 
  customer_id,
  city,
  state
FROM crm_service_locations
WHERE state IS NOT NULL
  AND state ILIKE 'KY'
LIMIT 20;
