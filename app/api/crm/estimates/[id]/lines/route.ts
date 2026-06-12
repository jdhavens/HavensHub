import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST — add line from catalog row
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const { id: estimateId } = await params;
    const body = await request.json();
    const catalogId = body.catalog_id as string | undefined;
    const quantity = Number(body.quantity);

    if (!catalogId || typeof catalogId !== 'string') {
      return NextResponse.json({ error: 'catalog_id is required' }, { status: 400 });
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return NextResponse.json({ error: 'quantity must be a positive number' }, { status: 400 });
    }

    const { data: est, error: e0 } = await supabaseAdmin
      .from('crm_estimates')
      .select('id')
      .eq('id', estimateId)
      .maybeSingle();

    if (e0 || !est) {
      return NextResponse.json({ error: 'Estimate not found' }, { status: 404 });
    }

    const { data: cat, error: e1 } = await supabaseAdmin
      .from('crm_pricing_catalog')
      .select('id, brand, model_number, cost, price_list_name, start_date')
      .eq('id', catalogId)
      .maybeSingle();

    if (e1 || !cat) {
      return NextResponse.json({ error: 'Catalog row not found' }, { status: 404 });
    }

    const { data: maxRow } = await supabaseAdmin
      .from('crm_estimate_lines')
      .select('line_order')
      .eq('estimate_id', estimateId)
      .order('line_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextOrder = (maxRow?.line_order ?? -1) + 1;

    const { data: line, error: e2 } = await supabaseAdmin
      .from('crm_estimate_lines')
      .insert({
        estimate_id: estimateId,
        catalog_id: cat.id,
        line_order: nextOrder,
        quantity,
        unit_cost: cat.cost,
        brand: cat.brand,
        model_number: cat.model_number,
        price_list_name: cat.price_list_name,
        start_date: cat.start_date,
      })
      .select()
      .single();

    if (e2) {
      console.error(e2);
      return NextResponse.json({ error: e2.message }, { status: 500 });
    }

    return NextResponse.json({ line }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to add line' }, { status: 500 });
  }
}
