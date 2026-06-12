import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendEstimatePdfToCustomerAndMarkSent } from '@/lib/estimate-email';

// GET — list estimates for an appointment
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: appointmentId } = await params;

    const { data: appt, error: apptErr } = await supabaseAdmin
      .from('crm_appointments')
      .select('id')
      .eq('id', appointmentId)
      .maybeSingle();

    if (apptErr || !appt) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    const { data, error } = await supabaseAdmin
      .from('crm_estimates')
      .select('id, appointment_id, title, status, notes, created_at, updated_at')
      .eq('appointment_id', appointmentId)
      .order('updated_at', { ascending: false });

    if (error) {
      if (error.message?.includes('relation') || error.code === '42P01') {
        return NextResponse.json(
          {
            error: 'Estimates table missing or needs migration. Run supabase/crm-estimates.sql (and crm-estimates-migrate-location-to-appointment.sql if upgrading).',
            details: error.message,
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to list estimates' }, { status: 500 });
  }
}

// POST — create estimate for appointment
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: appointmentId } = await params;

    const { data: appt, error: apptErr } = await supabaseAdmin
      .from('crm_appointments')
      .select('id')
      .eq('id', appointmentId)
      .maybeSingle();

    if (apptErr || !appt) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    let body: { title?: string; notes?: string | null } = {};
    try {
      body = await request.json();
    } catch {
      /* empty */
    }

    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Estimate';
    const notes = typeof body.notes === 'string' ? body.notes.trim() || null : null;

    const { data, error } = await supabaseAdmin
      .from('crm_estimates')
      .insert({
        appointment_id: appointmentId,
        title,
        notes,
        status: 'draft',
      })
      .select()
      .single();

    if (error) {
      console.error(error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const emailResult = await sendEstimatePdfToCustomerAndMarkSent(data.id);

    const { data: estimateFresh } = await supabaseAdmin
      .from('crm_estimates')
      .select()
      .eq('id', data.id)
      .single();

    return NextResponse.json(
      {
        estimate: estimateFresh ?? data,
        email: emailResult.ok
          ? 'skipped' in emailResult && emailResult.skipped
            ? { sent: false, reason: emailResult.skipped }
            : { sent: true, id: 'emailId' in emailResult ? emailResult.emailId : undefined }
          : { sent: false, error: emailResult.error },
      },
      { status: 201 }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to create estimate' }, { status: 500 });
  }
}
