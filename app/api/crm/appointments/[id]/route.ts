import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { enrichCrmAppointmentRows } from '@/lib/enrich-crm-appointments';
import type { CrmAppointmentJobType, CrmAppointmentStatus } from '@/lib/crm-appointment-types';
import { CRM_APPOINTMENT_JOB_TYPES, CRM_APPOINTMENT_STATUSES } from '@/lib/crm-appointment-types';
import { notifyCustomerAppointmentUpdated } from '@/lib/appointment-customer-notify';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id } = await params;

    const { data, error } = await supabaseAdmin.from('crm_appointments').select('*').eq('id', id).maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    let appointment;
    try {
      const [enriched] = await enrichCrmAppointmentRows(supabaseAdmin, [data]);
      appointment = enriched;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to load appointment' },
        { status: 500 }
      );
    }

    return NextResponse.json({ appointment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to load appointment' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id } = await params;

    const { data: current, error: curErr } = await supabaseAdmin
      .from('crm_appointments')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (curErr || !current) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    const body = await request.json();

    const update: Record<string, unknown> = {};

    if (typeof body.title === 'string') update.title = body.title.trim() || 'Service appointment';
    if (typeof body.notes === 'string' || body.notes === null) update.notes = body.notes;

    if (
      typeof body.status === 'string' &&
      CRM_APPOINTMENT_STATUSES.includes(body.status as CrmAppointmentStatus)
    ) {
      update.status = body.status;
    }

    if (
      typeof body.job_type === 'string' &&
      CRM_APPOINTMENT_JOB_TYPES.includes(body.job_type as CrmAppointmentJobType)
    ) {
      update.job_type = body.job_type;
    }

    if (typeof body.starts_at === 'string') {
      const s = new Date(body.starts_at);
      if (Number.isNaN(s.getTime())) {
        return NextResponse.json({ error: 'Invalid starts_at' }, { status: 400 });
      }
      update.starts_at = s.toISOString();
    }

    if (body.ends_at === null) {
      update.ends_at = null;
    } else if (typeof body.ends_at === 'string' && body.ends_at !== '') {
      const e = new Date(body.ends_at);
      if (Number.isNaN(e.getTime())) {
        return NextResponse.json({ error: 'Invalid ends_at' }, { status: 400 });
      }
      update.ends_at = e.toISOString();
    }

    if (body.refresh_service_club_from_location === true) {
      const { data: loc, error: locErr } = await supabaseAdmin
        .from('crm_service_locations')
        .select('club_member_status, membership_tier')
        .eq('id', current.location_id)
        .maybeSingle();

      if (!locErr && loc) {
        update.service_club_member = !!loc.club_member_status;
        update.membership_tier_snapshot = loc.membership_tier ?? null;
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const nextStarts = new Date((update.starts_at as string | undefined) ?? current.starts_at);
    const nextEnds =
      update.ends_at !== undefined
        ? update.ends_at === null
          ? null
          : new Date(update.ends_at as string)
        : current.ends_at
          ? new Date(current.ends_at)
          : null;

    if (nextEnds && nextEnds < nextStarts) {
      return NextResponse.json({ error: 'ends_at must be on or after starts_at' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.from('crm_appointments').update(update).eq('id', id).select().single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    void notifyCustomerAppointmentUpdated(data.location_id as string, {
      id: data.id,
      starts_at: data.starts_at,
      ends_at: data.ends_at ?? null,
      title: data.title,
      status: data.status,
      job_type: data.job_type,
      notes: data.notes ?? null,
    });

    let appointment;
    try {
      const [enriched] = await enrichCrmAppointmentRows(supabaseAdmin, [data]);
      appointment = enriched;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to load updated appointment' },
        { status: 500 }
      );
    }

    return NextResponse.json({ appointment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to update appointment' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id } = await params;
    const { error } = await supabaseAdmin.from('crm_appointments').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to delete appointment' }, { status: 500 });
  }
}
