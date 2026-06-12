import type { SupabaseClient } from '@supabase/supabase-js';
import type { CalendarAppointmentRow } from '@/lib/crm-calendar-types';

/**
 * Attach location + customer summary to raw crm_appointments rows (same shape as calendar API).
 */
export async function enrichCrmAppointmentRows(
  client: SupabaseClient,
  rows: Record<string, unknown>[]
): Promise<CalendarAppointmentRow[]> {
  if (rows.length === 0) return [];

  const locIds = [...new Set(rows.map((r) => r.location_id as string).filter(Boolean))];

  const locMap = new Map<
    string,
    { id: string; street: string | null; city: string | null; state: string | null; zip: string | null; customer_id: string }
  >();

  if (locIds.length > 0) {
    const { data: locations, error: lErr } = await client
      .from('crm_service_locations')
      .select('id, street, city, state, zip, customer_id')
      .in('id', locIds);

    if (lErr) throw new Error(lErr.message);
    for (const l of locations ?? []) {
      locMap.set(l.id, l);
    }
  }

  const custIds = [...new Set([...locMap.values()].map((l) => l.customer_id).filter(Boolean))];
  const custMap = new Map<string, { id: string; full_name: string }>();

  if (custIds.length > 0) {
    const { data: customers, error: cErr } = await client.from('crm_customers').select('id, full_name').in('id', custIds);

    if (cErr) throw new Error(cErr.message);
    for (const c of customers ?? []) {
      custMap.set(c.id, c);
    }
  }

  return rows.map((a) => {
    const loc = locMap.get(a.location_id as string);
    const customer = loc ? custMap.get(loc.customer_id) ?? null : null;
    const row = {
      ...a,
      job_type: (a.job_type as string | null) ?? 'maintenance',
      location: loc
        ? {
            id: loc.id,
            street: loc.street,
            city: loc.city,
            state: loc.state,
            zip: loc.zip,
            customer: customer ? { id: customer.id, full_name: customer.full_name } : null,
          }
        : null,
    };
    return row as CalendarAppointmentRow;
  });
}
