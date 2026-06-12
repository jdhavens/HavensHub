import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Fetch a single CRM customer by ID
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
    const { searchParams } = new URL(request.url);
    const includeLocations = searchParams.get('includeLocations') === 'true';

    const { data: customer, error } = await supabaseAdmin
      .from('crm_customers')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows returned
        return NextResponse.json(
          { error: 'Customer not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching CRM customer:', error);
      return NextResponse.json(
        { error: 'Failed to fetch customer', details: error.message },
        { status: 500 }
      );
    }

    if (includeLocations && customer) {
      const { data: locations, error: locError } = await supabaseAdmin
        .from('crm_service_locations')
        .select('*')
        .eq('customer_id', id)
        .order('created_at', { ascending: true });

      if (locError) {
        console.error('Error fetching CRM locations for customer:', locError);
        return NextResponse.json(
          { error: 'Failed to fetch customer locations', details: locError.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ ...customer, locations: locations ?? [] });
    }

    return NextResponse.json(customer);
  } catch (error) {
    console.error('Error in CRM customer GET API:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch customer',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// PATCH - Update a CRM customer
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

    // Validate that at least one field is being updated
    const allowedFields = [
      'full_name',
      'phone',
      'email',
      'club_member_status',
      'membership_tier',
      'effective_date',
    ];
    const updateData: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (field in body) {
        const v = body[field];
        if (field === 'club_member_status') {
          updateData[field] = Boolean(v);
        } else if (field === 'effective_date') {
          updateData[field] = v === null || v === '' ? null : v;
        } else if (field === 'membership_tier') {
          updateData[field] = v === null || v === '' ? null : v;
        } else {
          updateData[field] = v || null;
        }
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400 }
      );
    }

    const { data: customer, error } = await supabaseAdmin
      .from('crm_customers')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Customer not found' },
          { status: 404 }
        );
      }
      console.error('Error updating CRM customer:', error);
      return NextResponse.json(
        { error: 'Failed to update customer', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(customer);
  } catch (error) {
    console.error('Error in CRM customer PATCH API:', error);
    return NextResponse.json(
      {
        error: 'Failed to update customer',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
