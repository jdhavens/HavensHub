'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  Calendar,
  Plus,
  Award,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react';
import type { CrmAppointment, CrmAppointmentJobType, CrmAppointmentStatus } from '@/lib/crm-appointment-types';
import {
  APPOINTMENT_JOB_TYPE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  CRM_APPOINTMENT_JOB_TYPES,
  CRM_APPOINTMENT_STATUSES,
} from '@/lib/crm-appointment-types';

function formatRange(a: CrmAppointment): string {
  const start = new Date(a.starts_at);
  const end = a.ends_at ? new Date(a.ends_at) : null;
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  };
  if (!end) return start.toLocaleString(undefined, opts);
  return `${start.toLocaleString(undefined, opts)} – ${end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}

export default function LocationAppointmentsPage({ params }: { params: Promise<{ id: string }> }) {
  const [locationId, setLocationId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [address, setAddress] = useState<string>('');
  const [appointments, setAppointments] = useState<CrmAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('Service appointment');
  const [startsLocal, setStartsLocal] = useState('');
  const [endsLocal, setEndsLocal] = useState('');
  const [notes, setNotes] = useState('');
  const [jobType, setJobType] = useState<CrmAppointmentJobType>('maintenance');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => setLocationId(p.id));
  }, [params]);

  const load = useCallback(async () => {
    if (!locationId) return;
    setLoading(true);
    setError(null);
    try {
      const locRes = await fetch(`/api/crm/locations/${locationId}`, { cache: 'no-store' });
      if (!locRes.ok) {
        setError('Location not found');
        setAppointments([]);
        return;
      }
      const loc = await locRes.json();
      setCustomerId(loc.customer_id);
      const parts = [loc.street, [loc.city, loc.state, loc.zip].filter(Boolean).join(', ')].filter(Boolean);
      setAddress(parts.join(' · ') || '—');

      const res = await fetch(`/api/crm/locations/${locationId}/appointments`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load appointments');
      }
      setAppointments(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId || !startsLocal) return;
    setSaving(true);
    setError(null);
    try {
      const starts_at = new Date(startsLocal).toISOString();
      const ends_at =
        endsLocal.trim() === '' ? null : new Date(endsLocal).toISOString();
      if (ends_at && new Date(ends_at) < new Date(starts_at)) {
        setError('End time must be on or after start time.');
        setSaving(false);
        return;
      }
      const res = await fetch(`/api/crm/locations/${locationId}/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Service appointment',
          starts_at,
          ends_at,
          notes: notes.trim() || null,
          status: 'scheduled',
          job_type: jobType,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create');
      setAppointments((prev) => [...prev, json.appointment].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
      setNotes('');
      setEndsLocal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  const patchAppointment = async (id: string, patch: { status?: CrmAppointmentStatus; job_type?: CrmAppointmentJobType }) => {
    setError(null);
    try {
      const res = await fetch(`/api/crm/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed');
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? json.appointment : a)).sort((x, y) => x.starts_at.localeCompare(y.starts_at))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this appointment?')) return;
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/crm/appointments/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Delete failed');
      }
      setAppointments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-[#ED2725]" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <Link
        href={customerId ? `/customers/${customerId}/locations` : '/customers'}
        className="inline-flex items-center text-sm mb-4 hover:underline"
        style={{ color: '#ED2725' }}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to locations
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">Appointments</h1>
        <p className="text-gray-300 text-sm">{address}</p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{error}</div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-lg border p-4 md:p-6 mb-8 space-y-4"
        style={{ borderColor: '#e5e5e5' }}
      >
        <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: '#2f2f2f' }}>
          <Calendar className="w-5 h-5 text-[#ED2725]" />
          New appointment
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Start <span className="text-red-600">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={startsLocal}
              onChange={(e) => setStartsLocal(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              End (optional)
            </label>
            <input
              type="datetime-local"
              value={endsLocal}
              onChange={(e) => setEndsLocal(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Job type
            </label>
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value as CrmAppointmentJobType)}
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
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border rounded-lg text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
          </div>
        </div>
        <p className="text-xs text-gray-500">
          Service Club membership for this address is snapshotted when the appointment is created. Use &quot;Refresh
          club tag&quot; on a row if you need to update it after enrollment changes.
        </p>
        <button
          type="submit"
          disabled={saving || !startsLocal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ED2725] text-white font-semibold hover:bg-[#c21e1c] disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Add appointment
        </button>
      </form>

      <h2 className="text-lg font-semibold text-white mb-3">Scheduled &amp; past visits</h2>

      {appointments.length === 0 ? (
        <div className="bg-white rounded-lg border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <Calendar className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-600">No appointments yet. Add one above.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {appointments.map((a) => (
            <li
              key={a.id}
              className="bg-white rounded-lg border p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3"
              style={{ borderColor: '#e5e5e5' }}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <p className="font-semibold" style={{ color: '#2f2f2f' }}>
                    {a.title}
                  </p>
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-800 border border-gray-200"
                    title="Job type"
                  >
                    {APPOINTMENT_JOB_TYPE_LABELS[a.job_type ?? 'maintenance']}
                  </span>
                  {a.service_club_member ? (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200"
                      title={
                        a.membership_tier_snapshot
                          ? `Service Club: ${a.membership_tier_snapshot} (at booking)`
                          : 'Service Club member at this address (at booking)'
                      }
                    >
                      <Award className="w-3.5 h-3.5" />
                      Service Club
                      {a.membership_tier_snapshot ? ` · ${a.membership_tier_snapshot}` : ''}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">Not Service Club (at booking)</span>
                  )}
                </div>
                <p className="text-sm text-gray-700">{formatRange(a)}</p>
                {a.notes && <p className="text-sm text-gray-500 mt-2">{a.notes}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2 gap-y-2">
                  <label className="text-xs text-gray-500">Status</label>
                  <select
                    value={
                      CRM_APPOINTMENT_STATUSES.includes(a.status as CrmAppointmentStatus)
                        ? a.status
                        : 'scheduled'
                    }
                    onChange={(e) =>
                      patchAppointment(a.id, { status: e.target.value as CrmAppointmentStatus })
                    }
                    className="text-sm border rounded px-2 py-1 bg-white text-gray-900 max-w-[11rem]"
                    style={{ borderColor: '#e5e5e5' }}
                  >
                    {CRM_APPOINTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {APPOINTMENT_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <label className="text-xs text-gray-500 ml-1">Job type</label>
                  <select
                    value={a.job_type ?? 'maintenance'}
                    onChange={(e) =>
                      patchAppointment(a.id, { job_type: e.target.value as CrmAppointmentJobType })
                    }
                    className="text-sm border rounded px-2 py-1 bg-white text-gray-900 max-w-[11rem]"
                    style={{ borderColor: '#e5e5e5' }}
                  >
                    {CRM_APPOINTMENT_JOB_TYPES.map((jt) => (
                      <option key={jt} value={jt}>
                        {APPOINTMENT_JOB_TYPE_LABELS[jt]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      setError(null);
                      try {
                        const res = await fetch(`/api/crm/appointments/${a.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ refresh_service_club_from_location: true }),
                        });
                        const json = await res.json();
                        if (!res.ok) throw new Error(json.error || 'Refresh failed');
                        setAppointments((prev) =>
                          prev.map((x) => (x.id === a.id ? json.appointment : x))
                        );
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Refresh failed');
                      }
                    }}
                    className="text-xs font-medium text-[#ED2725] hover:underline"
                  >
                    Refresh club tag
                  </button>
                  {locationId && (
                    <Link
                      href={`/locations/${locationId}/appointments/${a.id}/estimates`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#ED2725] hover:underline ml-1"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Estimates
                    </Link>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => remove(a.id)}
                disabled={deletingId === a.id}
                className="p-2 text-gray-400 hover:text-red-600 self-start"
                title="Delete"
              >
                {deletingId === a.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
