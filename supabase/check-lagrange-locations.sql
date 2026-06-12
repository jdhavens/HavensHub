-- ============================================================================
-- SQL Queries to Check LaGrange Locations and Customers
-- ============================================================================

-- 1. Check all locations with city containing "lagrang" (case-insensitive)
SELECT 
  id,
  customer_id,
  street,
  city,
  state,
  zip,
  created_at
FROM crm_service_locations
WHERE LOWER(city) LIKE '%lagrang%'
ORDER BY city, state;

-- 2. Check exact city values (to see if there are spelling variations)
SELECT DISTINCT
  city,
  state,
  COUNT(*) as location_count
FROM crm_service_locations
WHERE LOWER(city) LIKE '%lagrang%'
GROUP BY city, state
ORDER BY city, state;

-- 3. Check customers that have locations in LaGrange
SELECT DISTINCT
  c.id,
  c.full_name,
  c.phone,
  c.email,
  l.city,
  l.state,
  l.street,
  l.zip
FROM crm_customers c
INNER JOIN crm_service_locations l ON c.id = l.customer_id
WHERE LOWER(l.city) LIKE '%lagrang%'
ORDER BY c.full_name, l.city;

-- 4. Count total locations and customers for LaGrange
SELECT 
  COUNT(DISTINCT l.id) as total_locations,
  COUNT(DISTINCT l.customer_id) as total_customers
FROM crm_service_locations l
WHERE LOWER(l.city) LIKE '%lagrang%';

-- 5. Check for common variations (LaGrange, Lagrange, La Grange, etc.)
SELECT DISTINCT
  city,
  state,
  COUNT(*) as count
FROM crm_service_locations
WHERE LOWER(city) LIKE '%lagrang%' 
   OR LOWER(city) LIKE '%la grange%'
   OR LOWER(city) LIKE '%la-grange%'
GROUP BY city, state
ORDER BY count DESC;

-- 6. See all unique city values (to check for data quality issues)
SELECT DISTINCT
  city,
  COUNT(*) as location_count
FROM crm_service_locations
WHERE city IS NOT NULL
GROUP BY city
HAVING LOWER(city) LIKE '%lagrang%'
ORDER BY city;
