import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// POST enroll customer in membership tier
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { membershipTier, effectiveDate, signature } = body;

    if (!membershipTier) {
      return NextResponse.json(
        { error: 'Membership tier is required' },
        { status: 400 }
      );
    }

    if (!effectiveDate) {
      return NextResponse.json(
        { error: 'Effective date is required' },
        { status: 400 }
      );
    }

    // Update customer membership
    const { data, error } = await supabase
      .from('customers')
      .update({
        membership_tier: membershipTier,
        effective_date: effectiveDate,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error enrolling customer:', error);
      return NextResponse.json({ 
        error: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code
      }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Customer not found or update failed' }, { status: 404 });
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

    // TODO: Store signature if needed (you might want to create a separate signatures table)
    // For now, we're just updating the membership

    return NextResponse.json({ customer, success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to enroll customer' },
      { status: 500 }
    );
  }
}
