-- ============================================================================
-- VIEW: Unique Location Filter Options
-- ============================================================================
-- This view provides distinct cities and states for filter dropdowns
-- Much more efficient than fetching all locations and deduplicating client-side

CREATE OR REPLACE VIEW crm_location_filter_options AS
SELECT DISTINCT
  city,
  state
FROM crm_service_locations
WHERE city IS NOT NULL OR state IS NOT NULL
ORDER BY state, city;

-- Index to improve view performance
CREATE INDEX IF NOT EXISTS idx_crm_service_locations_city_state 
ON crm_service_locations(city, state) 
WHERE city IS NOT NULL OR state IS NOT NULL;

-- Grant access to the view (adjust based on your RLS policies)
-- For development, you may want to allow public access
-- For production, ensure proper RLS policies are in place
