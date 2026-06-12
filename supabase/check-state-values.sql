-- Check what state values exist in the database
SELECT DISTINCT
  state,
  COUNT(*) as location_count,
  COUNT(DISTINCT customer_id) as customer_count
FROM crm_service_locations
WHERE state IS NOT NULL
GROUP BY state
ORDER BY state;

-- Check specifically for KY
SELECT 
  id,
  customer_id,
  city,
  state,
  zip
FROM crm_service_locations
WHERE LOWER(state) LIKE '%ky%' OR state = 'KY' OR state = 'Kentucky'
ORDER BY state, city;

-- Check all unique states (case-sensitive)
SELECT DISTINCT state
FROM crm_service_locations
WHERE state IS NOT NULL
ORDER BY state;
