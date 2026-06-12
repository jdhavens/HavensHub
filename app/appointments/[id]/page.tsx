'use client';

import { useEffect, useState, use, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  MapPin,
  Calendar as CalendarIcon,
  FileSpreadsheet,
  Award,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import type { CalendarAppointmentRow } from '@/lib/crm-calendar-types';
import {
  APPOINTMENT_JOB_TYPE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  CRM_APPOINTMENT_JOB_TYPES,
  CRM_APPOINTMENT_STATUSES,
  type CrmAppointmentJobType,
  type CrmAppointmentStatus,
} from '@/lib/crm-appointment-types';

function formatAddress(loc: NonNullable<CalendarAppointmentRow['location']>): string {
  const line = [loc.street, [loc.city, loc.state, loc.zip].filter(Boolean).join(', ')].filter(Boolean);
  return line.join(' · ') || 'Address on file';
}

function statusLabel(s: string): string {
  if (CRM_APPOINTMENT_STATUSES.includes(s as CrmAppointmentStatus)) {
    return APPOINTMENT_STATUS_LABELS[s as CrmAppointmentStatus];
  }
  return s;
}

function jobLabel(j: string | null): string {
  const key = j && (CRM_APPOINTMENT_JOB_TYPES as readonly string[]).includes(j) ? j : 'maintenance';
  return APPOINTMENT_JOB_TYPE_LABELS[key as CrmAppointmentJobType];
}

/** For <input type="datetime-local" /> in local timezone */
function isoToDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Draft = {
  title: string;
  notes: string;
  status: CrmAppointmentStatus;
  job_type: CrmAppointmentJobType;
  startsLocal: string;
  endsLocal: string;
  refreshClub: boolean;
};

function draftFromAppointment(a: CalendarAppointmentRow): Draft {
  return {
    title: a.title,
    notes: a.notes ?? '',
    status: CRM_APPOINTMENT_STATUSES.includes(a.status as CrmAppointmentStatus)
      ? (a.status as CrmAppointmentStatus)
      : 'scheduled',
    job_type:
      a.job_type && CRM_APPOINTMENT_JOB_TYPES.includes(a.job_type as CrmAppointmentJobType)
        ? (a.job_type as CrmAppointmentJobType)
        : 'maintenance',
    startsLocal: isoToDatetimeLocal(a.starts_at),
    endsLocal: a.ends_at ? isoToDatetimeLocal(a.ends_at) : '',
    refreshClub: false,
  };
}

export default function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [appointment, setAppointment] = useState<CalendarAppointmentRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/appointments/${id}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Not found');
      setAppointment(json.appointment);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
      setAppointment(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = () => {
    if (!appointment) return;
    setDraft(draftFromAppointment(appointment));
    setSaveError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraft(null);
    setSaveError(null);
    setEditing(false);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (!draft.startsLocal.trim()) {
        setSaveError('Start date & time is required.');
        setSaving(false);
        return;
      }
      const starts_at = new Date(draft.startsLocal).toISOString();
      let ends_at: string | null = null;
      if (draft.endsLocal.trim()) {
        ends_at = new Date(draft.endsLocal).toISOString();
        if (new Date(ends_at) < new Date(starts_at)) {
          setSaveError('End must be on or after start.');
          setSaving(false);
          return;
        }
      }

      const body: Record<string, unknown> = {
        title: draft.title.trim() || 'Service appointment',
        notes: draft.notes.trim() || null,
        status: draft.status,
        job_type: draft.job_type,
        starts_at,
        ends_at,
      };
      if (draft.refreshClub) {
        body.refresh_service_club_from_location = true;
      }

      const res = await fetch(`/api/crm/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setAppointment(json.appointment);
      setEditing(false);
      setDraft(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-8 max-w-2xl mx-auto flex justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-[#ED2725]" />
      </div>
    );
  }

  if (error || !appointment) {
    return (
      <div className="p-4 md:p-8 max-w-2xl mx-auto">
        <Link href="/appointments" className="inline-flex items-center text-sm text-[#ED2725] hover:underline mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to schedule
        </Link>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{error || 'Not found'}</div>
      </div>
    );
  }

  const loc = appointment.location;
  const starts = new Date(appointment.starts_at);
  const ends = appointment.ends_at ? new Date(appointment.ends_at) : null;

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto pb-24 md:pb-8">
      <Link
        href="/appointments"
        className="inline-flex items-center text-sm text-white/90 hover:text-[#ED2725] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to calendar
      </Link>

      <div className="bg-white rounded-xl border p-5 sm:p-6" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <CalendarIcon className="w-8 h-8 text-[#ED2725] flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              {editing && draft ? (
                <label className="block">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</span>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((d) => (d ? { ...d, title: e.target.value } : d))}
                    className="mt-1 w-full px-3 py-2 border rounded-lg text-gray-900 text-lg font-bold"
                    style={{ borderColor: '#e5e5e5' }}
                  />
                </label>
              ) : (
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 break-words">{appointment.title}</h1>
              )}
              {!editing && (
                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-800 font-medium">
                    {statusLabel(appointment.status)}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-red-50 text-[#c21e1c] font-medium">
                    {jobLabel(appointment.job_type)}
                  </span>
                  {appointment.service_club_member && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      Service Club
                      {appointment.membership_tier_snapshot ? ` · ${appointment.membership_tier_snapshot}` : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          {!editing ? (
            <button
              type="button"
              onClick={startEdit}
              className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-gray-800 text-sm font-medium hover:bg-gray-50 min-h-[44px]"
            >
              <Pencil className="w-4 h-4" />
              Edit
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={cancelEdit}
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-gray-800 text-sm font-medium hover:bg-gray-50 min-h-[44px] disabled:opacity-50"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#ED2725] text-white text-sm font-semibold hover:bg-[#c21e1c] min-h-[44px] disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>
          )}
        </div>

        {saveError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{saveError}</div>
        )}

        {editing && draft ? (
          <div className="space-y-4 mb-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</label>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((d) =>
                      d ? { ...d, status: e.target.value as CrmAppointmentStatus } : d
                    )
                  }
                  className="w-full px-3 py-2 border rounded-lg text-gray-900 bg-white"
                  style={{ borderColor: '#e5e5e5' }}
                >
                  {CRM_APPOINTMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {APPOINTMENT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Job type</label>
                <select
                  value={draft.job_type}
                  onChange={(e) =>
                    setDraft((d) =>
                      d ? { ...d, job_type: e.target.value as CrmAppointmentJobType } : d
                    )
                  }
                  className="w-full px-3 py-2 border rounded-lg text-gray-900 bg-white"
                  style={{ borderColor: '#e5e5e5' }}
                >
                  {CRM_APPOINTMENT_JOB_TYPES.map((jt) => (
                    <option key={jt} value={jt}>
                      {APPOINTMENT_JOB_TYPE_LABELS[jt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                  Start <span className="text-red-600">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  value={draft.startsLocal}
                  onChange={(e) => setDraft((d) => (d ? { ...d, startsLocal: e.target.value } : d))}
                  className="w-full px-3 py-2 border rounded-lg text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                  End (optional)
                </label>
                <input
                  type="datetime-local"
                  value={draft.endsLocal}
                  onChange={(e) => setDraft((d) => (d ? { ...d, endsLocal: e.target.value } : d))}
                  className="w-full px-3 py-2 border rounded-lg text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</label>
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft((d) => (d ? { ...d, notes: e.target.value } : d))}
                rows={4}
                className="w-full px-3 py-2 border rounded-lg text-gray-900"
                style={{ borderColor: '#e5e5e5' }}
              />
            </div>
            <label className="flex items-start gap-2 cursor-pointer text-sm text-gray-700">
              <input
                type="checkbox"
                checked={draft.refreshClub}
                onChange={(e) => setDraft((d) => (d ? { ...d, refreshClub: e.target.checked } : d))}
                className="mt-1 rounded border-gray-300"
              />
              <span>Refresh Service Club tag from the current location record (membership tier / active status)</span>
            </label>
          </div>
        ) : (
          <div className="space-y-4 text-gray-800">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">When</h2>
              <p className="text-base">
                {starts.toLocaleString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {ends
                  ? ` – ${ends.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
                  : ''}
              </p>
            </div>

            {loc && (
              <>
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">Customer</h2>
                  <p className="text-base font-medium">
                    {loc.customer ? (
                      <Link href={`/customers/${loc.customer.id}`} className="text-[#ED2725] hover:underline">
                        {loc.customer.full_name}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">Service address</h2>
                  <p className="text-sm flex items-start gap-2">
                    <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-500" />
                    <span>{formatAddress(loc)}</span>
                  </p>
                </div>
              </>
            )}

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">Notes</h2>
              {appointment.notes ? (
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{appointment.notes}</p>
              ) : (
                <p className="text-sm text-gray-400 italic">No notes</p>
              )}
            </div>
          </div>
        )}

        <div className="mt-8 pt-6 border-t flex flex-col sm:flex-row gap-3 flex-wrap" style={{ borderColor: '#e5e5e5' }}>
          {loc && (
            <>
              <Link
                href={`/locations/${loc.id}/appointments`}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg bg-gray-100 text-gray-900 font-semibold text-sm hover:bg-gray-200"
              >
                Location appointments
              </Link>
              <Link
                href={`/locations/${loc.id}/appointments/${id}/estimates`}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg bg-[#ED2725] text-white font-semibold text-sm hover:bg-[#c21e1c] gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Estimates
              </Link>
              {loc.customer && (
                <Link
                  href={`/customers/${loc.customer.id}/locations`}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg border border-gray-300 text-gray-800 font-medium text-sm hover:bg-gray-50"
                >
                  Customer locations
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
