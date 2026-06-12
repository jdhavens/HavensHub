import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// GET single customer by ID
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
      }
      console.error('Error fetching customer:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Transform database fields to match frontend interface
    const customer = {
      id: data.id,
      name: data.name,
      area: data.area,
      equipmentAge: data.equipment_age,
      membershipTier: data.membership_tier,
      effectiveDate: data.effective_date,
    };

    return NextResponse.json(customer);
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch customer' },
      { status: 500 }
    );
  }
}

// PATCH update customer
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, area, equipmentAge, membershipTier, effectiveDate } = body;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (area !== undefined) updateData.area = area;
    if (equipmentAge !== undefined) updateData.equipment_age = equipmentAge;
    if (membershipTier !== undefined) updateData.membership_tier = membershipTier || null;
    if (effectiveDate !== undefined) updateData.effective_date = effectiveDate || null;

    const { data, error } = await supabase
      .from('customers')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating customer:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Transform response
    const customer = {
      id: data.id,
      name: data.name,
      area: data.area,
      equipmentAge: data.equipment_age,
      membershipTier: data.membership_tier,
      // Format date as YYYY-MM-DD string if it exists
      effectiveDate: data.effective_date 
        ? (typeof data.effective_date === 'string' 
          ? data.effective_date.split('T')[0] 
          : new Date(data.effective_date).toISOString().split('T')[0])
        : undefined,
    };

    return NextResponse.json(customer);
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to update customer' },
      { status: 500 }
    );
  }
}

// DELETE customer
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from('customers')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting customer:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to delete customer' },
      { status: 500 }
    );
  }
}
