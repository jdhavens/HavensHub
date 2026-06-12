/** CRM service location summary (may include service agreement fields) */
export interface CrmServiceLocationSummary {
  id: string;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  membership_tier?: string | null;
  effective_date?: string | null;
  club_member_status?: boolean;
  /** Set when removed from the plan; cleared on re-enrollment */
  drop_date?: string | null;
}

/** @deprecated Use location-based enrollment; kept for gradual migration */
export interface MembershipCrmCustomer {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  club_member_status?: boolean;
  membership_tier?: string | null;
  effective_date?: string | null;
  locations?: CrmServiceLocationSummary[];
}

/** Enrollment context: one service location + wallet customer for Service Club flow */
export interface MembershipEnrollmentContext {
  customer: {
    id: string;
    full_name: string;
    phone: string | null;
    email: string | null;
  };
  location: CrmServiceLocationSummary;
}

export function formatCrmLocationArea(locations?: CrmServiceLocationSummary[]): string {
  if (!locations?.length) return '—';
  const first = locations[0];
  const parts = [first.city, first.state].filter(Boolean);
  return parts.length ? parts.join(', ') : '—';
}

/** Full address string for PDFs / enrollment for a single service location */
/** Tiers used for Service Club / service agreement UI */
export const SERVICE_CLUB_TIER_NAMES = ['Essentials', 'Value', 'Max'] as const;
export type ServiceClubTierName = (typeof SERVICE_CLUB_TIER_NAMES)[number];

/**
 * Returns the active plan tier for a service location, or null if not enrolled
 * (inactive, dropped, or missing tier).
 */
export function getActiveServicePlanTier(
  location:
    | Pick<CrmServiceLocationSummary, 'club_member_status' | 'membership_tier' | 'drop_date'>
    | null
    | undefined
): ServiceClubTierName | null {
  if (!location) return null;
  if (location.club_member_status !== true) return null;
  if (location.drop_date) return null;
  const raw = location.membership_tier?.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const match = SERVICE_CLUB_TIER_NAMES.find((t) => t.toLowerCase() === lower);
  return match ?? null;
}

export function formatSingleLocationAddress(loc: {
  street?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}): string {
  const streetPart = loc.street?.trim() || '';
  const cityLine = [loc.city, loc.state, loc.zip].filter(Boolean).join(', ');
  if (streetPart && cityLine) return `${streetPart} · ${cityLine}`;
  if (streetPart) return streetPart;
  if (cityLine) return cityLine;
  return '—';
}
