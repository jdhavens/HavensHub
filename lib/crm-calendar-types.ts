/** Appointment row returned by GET /api/crm/appointments (calendar range) */
export type CalendarAppointmentRow = {
  id: string;
  location_id: string;
  starts_at: string;
  ends_at: string | null;
  title: string;
  notes: string | null;
  status: string;
  job_type: string | null;
  service_club_member: boolean;
  membership_tier_snapshot: string | null;
  created_at: string;
  updated_at: string;
  location: {
    id: string;
    street: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    customer: { id: string; full_name: string } | null;
  } | null;
};
