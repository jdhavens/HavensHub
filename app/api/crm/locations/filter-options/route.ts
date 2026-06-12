import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Fetch unique cities and states for filter dropdowns
// Uses the crm_location_filter_options view for optimal performance
export async function GET(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    // Try to use the view first (if it exists)
    let { data: filterOptions, error: viewError } = await supabaseAdmin
      .from('crm_location_filter_options')
      .select('city, state')
      .order('state', { ascending: true })
      .order('city', { ascending: true });

    // Fallback: Query distinct values directly from the table if view doesn't exist
    if (viewError) {
      const { data: locations, error: locationsError } = await supabaseAdmin
        .from('crm_service_locations')
        .select('city, state')
        .not('city', 'is', null)
        .not('state', 'is', null);

      if (locationsError) {
        console.error('Error fetching location filter options:', locationsError);
        return NextResponse.json(
          { error: 'Failed to fetch filter options', details: locationsError.message },
          { status: 500 }
        );
      }

      // Deduplicate cities and states
      const cities = new Set<string>();
      const states = new Set<string>();

      locations?.forEach((loc: any) => {
        if (loc.city) cities.add(loc.city);
        if (loc.state) states.add(loc.state);
      });

      return NextResponse.json({
        cities: Array.from(cities).sort(),
        states: Array.from(states).sort(),
      });
    }

    // Process view results
    const cities = new Set<string>();
    const states = new Set<string>();

    filterOptions?.forEach((option: any) => {
      if (option.city) cities.add(option.city);
      if (option.state) states.add(option.state);
    });

    return NextResponse.json({
      cities: Array.from(cities).sort(),
      states: Array.from(states).sort(),
    });
  } catch (error) {
    console.error('Error in filter options API:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch filter options',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
