import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

/** LIKE pattern for PostgREST .ilike() */
function likePattern(userInput: string): string {
  const trimmed = userInput
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/,/g, ' ');
  return `%${trimmed}%`;
}

const SELECT =
  'id, brand, model_number, cost, price_list_name, start_date';

const SELECT_LIST =
  'id, brand, model_number, cost, price_list_name, start_date, created_at, updated_at';

function parseCatalogBody(body: unknown): {
  brand: string;
  model_number: string;
  cost: number;
  price_list_name: string;
  start_date: string;
} | { error: string } {
  if (!body || typeof body !== 'object') {
    return { error: 'invalid JSON body' };
  }
  const b = body as Record<string, unknown>;
  const brand = typeof b.brand === 'string' ? b.brand.trim() : '';
  const model_number = typeof b.model_number === 'string' ? b.model_number.trim() : '';
  const price_list_name =
    typeof b.price_list_name === 'string' ? b.price_list_name.trim() : '';
  const start_date = typeof b.start_date === 'string' ? b.start_date.trim() : '';
  const costRaw = b.cost;
  const cost =
    typeof costRaw === 'number'
      ? costRaw
      : typeof costRaw === 'string'
        ? parseFloat(costRaw)
        : NaN;

  if (!brand) return { error: 'brand is required' };
  if (!model_number) return { error: 'model_number is required' };
  if (!price_list_name) return { error: 'price_list_name is required' };
  if (!start_date || !/^\d{4}-\d{2}-\d{2}$/.test(start_date)) {
    return { error: 'start_date must be YYYY-MM-DD' };
  }
  if (!Number.isFinite(cost) || cost < 0) {
    return { error: 'cost must be a non-negative number' };
  }

  return { brand, model_number, cost, price_list_name, start_date };
}

const LIST_SORT_COLUMNS = new Set([
  'updated_at',
  'created_at',
  'brand',
  'model_number',
  'cost',
  'price_list_name',
  'start_date',
]);

// GET — list recent rows (?list=1) or search catalog for estimate builder (merge brand / model / price_list matches)
export async function GET(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }
    const admin = supabaseAdmin;

    const { searchParams } = new URL(request.url);
    const listMode = searchParams.get('list') === '1' || searchParams.get('list') === 'true';
    const q = searchParams.get('q')?.trim() ?? '';
    const limit = Math.min(parseInt(searchParams.get('limit') || '40', 10) || 40, 100);
    const priceList = searchParams.get('price_list_name')?.trim();

    if (listMode) {
      const sortRaw = searchParams.get('sort')?.trim() ?? 'updated_at';
      const sortCol = LIST_SORT_COLUMNS.has(sortRaw) ? sortRaw : 'updated_at';
      const orderRaw = searchParams.get('order')?.trim().toLowerCase() ?? 'desc';
      const ascending = orderRaw === 'asc';

      const pageRaw = parseInt(searchParams.get('page') || '1', 10);
      const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
      const pageSizeRaw = parseInt(searchParams.get('page_size') || '25', 10);
      const pageSize = Math.min(Math.max(Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1 ? pageSizeRaw : 25, 1), 100);
      const offset = (page - 1) * pageSize;
      const rangeEnd = offset + pageSize - 1;

      const baseSelect = (withCount: boolean) => {
        let qb = admin
          .from('crm_pricing_catalog')
          .select(SELECT_LIST, withCount ? { count: 'exact' } : undefined);
        if (priceList) {
          qb = qb.eq('price_list_name', priceList);
        }
        return qb;
      };

      const applyOrders = (qb: ReturnType<typeof baseSelect>) => {
        let q2 = qb;
        if (sortCol === 'brand') {
          q2 = q2.order('brand', { ascending }).order('model_number', { ascending });
        } else if (sortCol === 'model_number') {
          q2 = q2.order('model_number', { ascending }).order('brand', { ascending });
        } else {
          q2 = q2.order(sortCol, { ascending });
        }
        return q2;
      };

      /** Filters → order → range; count from select(..., { count: 'exact' }) */
      let qb = baseSelect(true);
      if (q.length >= 1) {
        const pat = likePattern(q);
        qb = qb.or(`brand.ilike.${pat},model_number.ilike.${pat},price_list_name.ilike.${pat}`);
      }
      qb = applyOrders(qb);
      qb = qb.range(offset, rangeEnd);

      const { data, error, count } = await qb;
      if (error) {
        console.error('pricing-catalog list:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const total = typeof count === 'number' ? count : (data ?? []).length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));

      const meta = {
        page,
        page_size: pageSize,
        total,
        total_pages: totalPages,
      };

      return NextResponse.json({ data: data ?? [], ...meta });
    }

    if (q.length < 1) {
      return NextResponse.json({ data: [] });
    }

    const pat = likePattern(q);

    const base = () => {
      let qb = admin
        .from('crm_pricing_catalog')
        .select(SELECT)
        .order('brand', { ascending: true })
        .order('model_number', { ascending: true })
        .limit(limit);
      if (priceList) {
        qb = qb.eq('price_list_name', priceList);
      }
      return qb;
    };

    const [r1, r2, r3] = await Promise.all([
      base().ilike('brand', pat),
      base().ilike('model_number', pat),
      base().ilike('price_list_name', pat),
    ]);

    const err = r1.error || r2.error || r3.error;
    if (err) {
      console.error('pricing-catalog search:', err);
      return NextResponse.json({ error: err.message }, { status: 500 });
    }

    type Row = {
      id: string;
      brand: string;
      model_number: string;
      cost: number;
      price_list_name: string;
      start_date: string;
    };
    const merged = new Map<string, Row>();
    for (const row of [...(r1.data ?? []), ...(r2.data ?? []), ...(r3.data ?? [])]) {
      if (row && typeof row === 'object' && 'id' in row) merged.set(row.id as string, row as Row);
    }
    const data = Array.from(merged.values())
      .sort((a, b) => a.brand.localeCompare(b.brand) || a.model_number.localeCompare(b.model_number))
      .slice(0, limit);

    return NextResponse.json({ data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to search catalog' }, { status: 500 });
  }
}

// POST — add one catalog row (manual entry; same unique constraint as imports)
export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 });
    }

    const parsed = parseCatalogBody(raw);
    if ('error' in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('crm_pricing_catalog')
      .insert({
        brand: parsed.brand,
        model_number: parsed.model_number,
        cost: parsed.cost,
        price_list_name: parsed.price_list_name,
        start_date: parsed.start_date,
      })
      .select(SELECT)
      .single();

    if (error) {
      const msg = error.message || '';
      if (msg.includes('duplicate') || msg.includes('unique') || error.code === '23505') {
        return NextResponse.json(
          {
            error:
              'A row with this brand, model, price list, and start date already exists. Change one field or edit the existing row.',
          },
          { status: 409 }
        );
      }
      console.error('pricing-catalog insert:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ item: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to add catalog item' }, { status: 500 });
  }
}
