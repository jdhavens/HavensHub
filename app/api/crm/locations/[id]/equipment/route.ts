import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET — list equipment systems for a service location
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const { id: locationId } = await params;

    const { data: location, error: locError } = await supabaseAdmin
      .from('crm_service_locations')
      .select('id')
      .eq('id', locationId)
      .single();

    if (locError || !location) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 });
    }

    const { data: rows, error } = await supabaseAdmin
      .from('crm_equipment_systems')
      .select('*')
      .eq('location_id', locationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error listing equipment:', error);
      return NextResponse.json(
        { error: 'Failed to list equipment', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ data: rows ?? [] });
  } catch (error) {
    console.error('Equipment list API:', error);
    return NextResponse.json(
      { error: 'Failed to list equipment' },
      { status: 500 }
    );
  }
}

// POST — add an equipment system to a location
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const { id: locationId } = await params;
    const body = await request.json();

    const { data: location, error: locError } = await supabaseAdmin
      .from('crm_service_locations')
      .select('id')
      .eq('id', locationId)
      .single();

    if (locError || !location) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 });
    }

    const equipment_type =
      typeof body.equipment_type === 'string' && body.equipment_type.trim()
        ? body.equipment_type.trim()
        : 'Unknown/Needs Inspection';
    const brand =
      typeof body.brand === 'string' && body.brand.trim()
        ? body.brand.trim()
        : 'Unknown';
    const last_service_date =
      body.last_service_date === null || body.last_service_date === ''
        ? null
        : String(body.last_service_date);
    const filter_size =
      body.filter_size === null || body.filter_size === ''
        ? null
        : String(body.filter_size).trim();

    const { data: row, error } = await supabaseAdmin
      .from('crm_equipment_systems')
      .insert({
        location_id: locationId,
        equipment_type,
        brand,
        last_service_date,
        filter_size,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating equipment:', error);
      return NextResponse.json(
        { error: 'Failed to create equipment', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    console.error('Equipment create API:', error);
    return NextResponse.json(
      { error: 'Failed to create equipment' },
      { status: 500 }
    );
  }
}
