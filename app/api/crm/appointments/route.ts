import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { enrichCrmAppointmentRows } from '@/lib/enrich-crm-appointments';

// GET — all appointments in a time range (for calendar). Query: from, to (ISO strings)
export async function GET(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    if (!from || !to) {
      return NextResponse.json(
        { error: 'Query parameters "from" and "to" (ISO date/time) are required' },
        { status: 400 }
      );
    }

    const fromD = new Date(from);
    const toD = new Date(to);
    if (Number.isNaN(fromD.getTime()) || Number.isNaN(toD.getTime())) {
      return NextResponse.json({ error: 'Invalid from or to date' }, { status: 400 });
    }

    const { data: appointments, error: aErr } = await supabaseAdmin
      .from('crm_appointments')
      .select('*')
      .gte('starts_at', fromD.toISOString())
      .lte('starts_at', toD.toISOString())
      .order('starts_at', { ascending: true });

    if (aErr) {
      if (aErr.message?.includes('relation') || aErr.code === '42P01') {
        return NextResponse.json(
          {
            error: 'Appointments table missing. Run supabase/crm-appointments.sql in the Supabase SQL Editor.',
            details: aErr.message,
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ error: aErr.message }, { status: 500 });
    }

    const rows = appointments ?? [];

    let data;
    try {
      data = await enrichCrmAppointmentRows(supabaseAdmin, rows);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to enrich appointments' },
        { status: 500 }
      );
    }

    return NextResponse.json({ data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to load appointments' }, { status: 500 });
  }
}
