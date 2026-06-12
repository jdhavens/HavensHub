export interface CrmEstimate {
  id: string;
  appointment_id: string;
  title: string;
  status: 'draft' | 'sent' | 'accepted' | 'declined';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmEstimateLine {
  id: string;
  estimate_id: string;
  catalog_id: string | null;
  line_order: number;
  quantity: number;
  unit_cost: number;
  brand: string;
  model_number: string;
  price_list_name: string;
  start_date: string | null;
  created_at: string;
  updated_at: string;
}

export function estimateLineExtended(line: CrmEstimateLine): number {
  return Number(line.quantity) * Number(line.unit_cost);
}

export function estimateTotal(lines: CrmEstimateLine[]): number {
  return lines.reduce((sum, l) => sum + estimateLineExtended(l), 0);
}
