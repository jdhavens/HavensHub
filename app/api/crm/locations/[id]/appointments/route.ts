import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import type { CrmAppointmentJobType, CrmAppointmentStatus } from '@/lib/crm-appointment-types';
import { CRM_APPOINTMENT_JOB_TYPES, CRM_APPOINTMENT_STATUSES } from '@/lib/crm-appointment-types';
import { notifyCustomerNewAppointment } from '@/lib/appointment-customer-notify';

// GET — list appointments for a location
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: locationId } = await params;

    const { data, error } = await supabaseAdmin
      .from('crm_appointments')
      .select('*')
      .eq('location_id', locationId)
      .order('starts_at', { ascending: true });

    if (error) {
      if (error.message?.includes('relation') || error.code === '42P01') {
        return NextResponse.json(
          {
            error: 'Appointments table missing. Run supabase/crm-appointments.sql in the Supabase SQL Editor.',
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
    return NextResponse.json({ error: 'Failed to list appointments' }, { status: 500 });
  }
}

// POST — create appointment for location (Service Club fields set by DB trigger from location)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: locationId } = await params;

    const { data: loc, error: locErr } = await supabaseAdmin
      .from('crm_service_locations')
      .select('id')
      .eq('id', locationId)
      .maybeSingle();

    if (locErr || !loc) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 });
    }

    let body: {
      starts_at?: string;
      ends_at?: string | null;
      title?: string;
      notes?: string | null;
      status?: string;
      job_type?: string;
    } = {};
    try {
      body = await request.json();
    } catch {
      /* empty */
    }

    if (!body.starts_at || typeof body.starts_at !== 'string') {
      return NextResponse.json({ error: 'starts_at is required (ISO date/time string)' }, { status: 400 });
    }

    const startsAt = new Date(body.starts_at);
    if (Number.isNaN(startsAt.getTime())) {
      return NextResponse.json({ error: 'Invalid starts_at' }, { status: 400 });
    }

    let endsAt: string | null = null;
    if (body.ends_at != null && body.ends_at !== '') {
      const e = new Date(body.ends_at);
      if (Number.isNaN(e.getTime())) {
        return NextResponse.json({ error: 'Invalid ends_at' }, { status: 400 });
      }
      if (e < startsAt) {
        return NextResponse.json({ error: 'ends_at must be on or after starts_at' }, { status: 400 });
      }
      endsAt = e.toISOString();
    }

    const title =
      typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Service appointment';
    const notes = typeof body.notes === 'string' ? body.notes.trim() || null : null;
    const status =
      typeof body.status === 'string' && CRM_APPOINTMENT_STATUSES.includes(body.status as CrmAppointmentStatus)
        ? (body.status as CrmAppointmentStatus)
        : 'scheduled';

    const job_type =
      typeof body.job_type === 'string' &&
      CRM_APPOINTMENT_JOB_TYPES.includes(body.job_type as CrmAppointmentJobType)
        ? (body.job_type as CrmAppointmentJobType)
        : 'maintenance';

    const { data, error } = await supabaseAdmin
      .from('crm_appointments')
      .insert({
        location_id: locationId,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt,
        title,
        notes,
        status,
        job_type,
      })
      .select()
      .single();

    if (error) {
      console.error(error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    void notifyCustomerNewAppointment(locationId, {
      id: data.id,
      starts_at: data.starts_at,
      ends_at: data.ends_at ?? null,
      title: data.title,
      status: data.status,
      job_type: data.job_type,
      notes: data.notes ?? null,
    });

    return NextResponse.json({ appointment: data }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to create appointment' }, { status: 500 });
  }
}
