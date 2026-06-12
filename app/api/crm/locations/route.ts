import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST - Create a new location
export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();

    if (!body.customer_id) {
      return NextResponse.json(
        { error: 'customer_id is required' },
        { status: 400 }
      );
    }

    const { data: location, error } = await supabaseAdmin
      .from('crm_service_locations')
      .insert({
        customer_id: body.customer_id,
        street: body.street || null,
        city: body.city || null,
        state: body.state || null,
        zip: body.zip || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating location:', error);
      return NextResponse.json(
        { error: 'Failed to create location', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(location, { status: 201 });
  } catch (error) {
    console.error('Error in location creation API:', error);
    return NextResponse.json(
      {
        error: 'Failed to create location',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// GET - Fetch locations (for filter options or by customer)
export async function GET(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10000', 10);
    const customerId = searchParams.get('customerId');
    const fullData = searchParams.get('full') === 'true';
    const includeEquipment = searchParams.get('includeEquipment') === 'true';

    const selectColumns =
      !fullData
        ? 'city, state'
        : includeEquipment
          ? '*, crm_equipment_systems(*)'
          : '*';

    let query = supabaseAdmin
      .from('crm_service_locations')
      .select(selectColumns)
      .limit(limit)
      .order('created_at', { ascending: false });

    if (customerId) {
      query = query.eq('customer_id', customerId);
    }

    const { data: locations, error } = await query;

    if (error) {
      console.error('Error fetching locations:', error);
      return NextResponse.json(
        { error: 'Failed to fetch locations', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: locations || [],
    });
  } catch (error) {
    console.error('Error in locations API:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch locations',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
