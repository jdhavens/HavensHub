-- Verify that customers with KY locations actually exist in crm_customers table

-- 1. Get customer IDs from KY locations
WITH ky_location_customers AS (
  SELECT DISTINCT customer_id
  FROM crm_service_locations
  WHERE state ILIKE 'KY'
)
SELECT 
  l.customer_id,
  c.full_name,
  c.phone,
  c.email,
  COUNT(l.id) as location_count
FROM ky_location_customers lc
LEFT JOIN crm_customers c ON lc.customer_id = c.id
LEFT JOIN crm_service_locations l ON c.id = l.customer_id AND l.state ILIKE 'KY'
GROUP BY l.customer_id, c.full_name, c.phone, c.email
ORDER BY c.full_name;

-- 2. Check if any customer IDs from locations don't exist in customers table
SELECT 
  l.customer_id,
  COUNT(*) as location_count
FROM crm_service_locations l
WHERE l.state ILIKE 'KY'
  AND l.customer_id NOT IN (SELECT id FROM crm_customers)
GROUP BY l.customer_id;

-- 3. Count total customers with KY locations
SELECT COUNT(DISTINCT customer_id) as total_customers_with_ky
FROM crm_service_locations
WHERE state ILIKE 'KY';
