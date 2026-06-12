import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Fetch a single location
export async function GET(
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

    const { id } = await params;

    const { data: location, error } = await supabaseAdmin
      .from('crm_service_locations')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Location not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching location:', error);
      return NextResponse.json(
        { error: 'Failed to fetch location', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(location);
  } catch (error) {
    console.error('Error in location API:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch location',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// PATCH - Update a location
export async function PATCH(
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

    const { id } = await params;
    const body = await request.json();

    const updateData: Record<string, unknown> = {};
    if ('street' in body) updateData.street = body.street ?? null;
    if ('city' in body) updateData.city = body.city ?? null;
    if ('state' in body) updateData.state = body.state ?? null;
    if ('zip' in body) updateData.zip = body.zip ?? null;
    if ('membership_tier' in body) {
      updateData.membership_tier =
        body.membership_tier === null || body.membership_tier === ''
          ? null
          : String(body.membership_tier);
    }
    if ('effective_date' in body) {
      const v = body.effective_date;
      updateData.effective_date = v === null || v === '' ? null : String(v);
    }
    if ('club_member_status' in body) {
      updateData.club_member_status = Boolean(body.club_member_status);
    }
    if ('drop_date' in body) {
      const v = body.drop_date;
      updateData.drop_date = v === null || v === '' ? null : String(v);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data: location, error } = await supabaseAdmin
      .from('crm_service_locations')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating location:', error);
      return NextResponse.json(
        { error: 'Failed to update location', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(location);
  } catch (error) {
    console.error('Error in location update API:', error);
    return NextResponse.json(
      {
        error: 'Failed to update location',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// DELETE - Delete a location
export async function DELETE(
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

    const { id } = await params;

    const { error } = await supabaseAdmin
      .from('crm_service_locations')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting location:', error);
      return NextResponse.json(
        { error: 'Failed to delete location', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in location delete API:', error);
    return NextResponse.json(
      {
        error: 'Failed to delete location',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
