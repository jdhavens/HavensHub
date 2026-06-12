import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST — enroll a service location in Service Club (updates crm_service_locations)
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
    const { membershipTier, effectiveDate } = body;

    if (!membershipTier || !['Essentials', 'Value', 'Max'].includes(membershipTier)) {
      return NextResponse.json(
        { error: 'Valid membership tier is required (Essentials, Value, or Max)' },
        { status: 400 }
      );
    }

    if (!effectiveDate) {
      return NextResponse.json(
        { error: 'Effective date is required' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('crm_service_locations')
      .update({
        membership_tier: membershipTier,
        effective_date: effectiveDate,
        club_member_status: true,
        drop_date: null,
      })
      .eq('id', locationId)
      .select()
      .single();

    if (error) {
      if (error.message?.includes('column') || error.code === '42703') {
        return NextResponse.json(
          {
            error: 'Database schema may be missing service agreement columns on locations',
            details:
              'Run supabase/crm-location-service-agreement.sql in the Supabase SQL Editor, then try again.',
            code: error.code,
          },
          { status: 500 }
        );
      }
      return NextResponse.json(
        { error: error.message, details: error.details, code: error.code },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: 'Location not found or update failed' }, { status: 404 });
    }

    return NextResponse.json({ location: data, success: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Failed to enroll location' }, { status: 500 });
  }
}
