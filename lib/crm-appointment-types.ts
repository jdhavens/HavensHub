export type CrmAppointmentStatus =
  | 'scheduled'
  | 'dispatched'
  | 'in_progress'
  | 'completed'
  | 'canceled';

export type CrmAppointmentJobType =
  | 'emergency_repair'
  | 'maintenance'
  | 'estimate'
  | 'installation';

/** Human-readable labels for UI */
export const APPOINTMENT_STATUS_LABELS: Record<CrmAppointmentStatus, string> = {
  scheduled: 'Scheduled',
  dispatched: 'Dispatched',
  in_progress: 'In progress',
  completed: 'Completed',
  canceled: 'Canceled',
};

export const APPOINTMENT_JOB_TYPE_LABELS: Record<CrmAppointmentJobType, string> = {
  emergency_repair: 'Emergency repair',
  maintenance: 'Maintenance',
  estimate: 'Estimate',
  installation: 'Installation',
};

export const CRM_APPOINTMENT_STATUSES: CrmAppointmentStatus[] = [
  'scheduled',
  'dispatched',
  'in_progress',
  'completed',
  'canceled',
];

export const CRM_APPOINTMENT_JOB_TYPES: CrmAppointmentJobType[] = [
  'emergency_repair',
  'maintenance',
  'estimate',
  'installation',
];

export interface CrmAppointment {
  id: string;
  location_id: string;
  starts_at: string;
  ends_at: string | null;
  title: string;
  notes: string | null;
  status: CrmAppointmentStatus;
  /** Present after job_type migration; default maintenance in UI if missing */
  job_type?: CrmAppointmentJobType;
  /** Snapshot: Service Club active at this location when booked */
  service_club_member: boolean;
  membership_tier_snapshot: string | null;
  created_at: string;
  updated_at: string;
}
