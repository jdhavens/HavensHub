import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

async function getEstimateWithLines(id: string) {
  const { data: estimate, error: e1 } = await supabaseAdmin!
    .from('crm_estimates')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (e1 || !estimate) return { estimate: null, lines: null, error: e1 };

  const { data: lines, error: e2 } = await supabaseAdmin!
    .from('crm_estimate_lines')
    .select('*')
    .eq('estimate_id', id)
    .order('line_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (e2) return { estimate: null, lines: null, error: e2 };

  return { estimate, lines: lines ?? [], error: null };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id } = await params;
    const { estimate, lines, error } = await getEstimateWithLines(id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!estimate) {
      return NextResponse.json({ error: 'Estimate not found' }, { status: 404 });
    }

    return NextResponse.json({ estimate, lines });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to load estimate' }, { status: 500 });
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
    const body = await request.json();

    const update: Record<string, unknown> = {};
    if (typeof body.title === 'string') update.title = body.title.trim() || 'Estimate';
    if (typeof body.notes === 'string' || body.notes === null) update.notes = body.notes;
    if (typeof body.status === 'string' && ['draft', 'sent', 'accepted', 'declined'].includes(body.status)) {
      update.status = body.status;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('crm_estimates')
      .update(update)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Estimate not found' }, { status: 404 });
    }

    return NextResponse.json({ estimate: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to update estimate' }, { status: 500 });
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
    const { error } = await supabaseAdmin.from('crm_estimates').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to delete estimate' }, { status: 500 });
  }
}
