import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET all customers (service role — same as other server APIs; avoids anon RLS issues)
export async function GET() {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          error: 'Supabase admin client not configured',
          hint: 'Set SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL in .env.local',
        },
        { status: 500 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('customers')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching customers:', error);
      return NextResponse.json(
        {
          error: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        },
        { status: 500 }
      );
    }

    // Handle empty data
    if (!data || data.length === 0) {
      return NextResponse.json([]);
    }

    // Transform database fields to match frontend interface
    const customers = data.map((customer) => ({
      id: customer.id,
      name: customer.name,
      area: customer.area,
      equipmentAge: customer.equipment_age,
      membershipTier: customer.membership_tier,
      // Format date as YYYY-MM-DD string if it exists
      effectiveDate: customer.effective_date 
        ? (typeof customer.effective_date === 'string' 
          ? customer.effective_date.split('T')[0] 
          : new Date(customer.effective_date).toISOString().split('T')[0])
        : undefined,
    }));

    return NextResponse.json(customers);
  } catch (error) {
    console.error('Unexpected error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch customers';
    return NextResponse.json(
      {
        error: message,
        hint:
          message.includes('fetch failed') || message.includes('ENOTFOUND')
            ? 'Cannot reach Supabase. Check internet, that the project is not paused (dashboard.supabase.com), and NEXT_PUBLIC_SUPABASE_URL in .env.local.'
            : undefined,
      },
      { status: 500 }
    );
  }
}

// POST create new customer
export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { name, area, equipmentAge, membershipTier, effectiveDate } = body;

    const { data, error } = await supabaseAdmin
      .from('customers')
      .insert({
        name,
        area,
        equipment_age: equipmentAge,
        membership_tier: membershipTier || null,
        effective_date: effectiveDate || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating customer:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Transform response
    const customer = {
      id: data.id,
      name: data.name,
      area: data.area,
      equipmentAge: data.equipment_age,
      membershipTier: data.membership_tier,
      effectiveDate: data.effective_date,
    };

    return NextResponse.json(customer, { status: 201 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to create customer' },
      { status: 500 }
    );
  }
}
