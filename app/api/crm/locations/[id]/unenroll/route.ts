import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

/** Default drop date in local calendar terms (YYYY-MM-DD) */
function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// POST — remove this service location from the Service Club / service agreement plan
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client is not configured' },
        { status: 500 }
      );
    }

    const { id: locationId } = await params;
    let dropDate = todayIsoDate();

    const text = await request.text();
    if (text.trim()) {
      let body: { dropDate?: string };
      try {
        body = JSON.parse(text) as { dropDate?: string };
      } catch {
        return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      if (body?.dropDate != null && String(body.dropDate).trim() !== '') {
        const raw = String(body.dropDate).trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
          return NextResponse.json(
            { error: 'dropDate must be YYYY-MM-DD' },
            { status: 400 }
          );
        }
        dropDate = raw;
      }
    }

    const { data, error } = await supabaseAdmin
      .from('crm_service_locations')
      .update({
        membership_tier: null,
        effective_date: null,
        club_member_status: false,
        drop_date: dropDate,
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
              'Run supabase/crm-schema.sql (or crm-location-service-agreement.sql) in the Supabase SQL Editor, then try again.',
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
    return NextResponse.json({ error: 'Failed to remove location from service agreement' }, { status: 500 });
  }
}
