'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, FileSpreadsheet, Plus } from 'lucide-react';

interface EstimateRow {
  id: string;
  appointment_id: string;
  title: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export default function AppointmentEstimatesListPage({
  params,
}: {
  params: Promise<{ id: string; appointmentId: string }>;
}) {
  const [locationId, setLocationId] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [address, setAddress] = useState<string>('');
  const [visitLabel, setVisitLabel] = useState<string>('');
  const [estimates, setEstimates] = useState<EstimateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => {
      setLocationId(p.id);
      setAppointmentId(p.appointmentId);
    });
  }, [params]);

  const load = useCallback(async () => {
    if (!locationId || !appointmentId) return;
    setLoading(true);
    setError(null);
    try {
      const locRes = await fetch(`/api/crm/locations/${locationId}`, { cache: 'no-store' });
      if (!locRes.ok) {
        setError('Location not found');
        setEstimates([]);
        return;
      }
      const loc = await locRes.json();
      setCustomerId(loc.customer_id);
      const parts = [loc.street, [loc.city, loc.state, loc.zip].filter(Boolean).join(', ')].filter(Boolean);
      setAddress(parts.join(' · ') || '—');

      const apptRes = await fetch(`/api/crm/appointments/${appointmentId}`, { cache: 'no-store' });
      const apptJson = await apptRes.json();
      if (!apptRes.ok) {
        setError(apptJson.error || 'Appointment not found');
        setEstimates([]);
        return;
      }
      const appt = apptJson.appointment;
      if (appt.location_id !== locationId) {
        setError('This appointment does not belong to this location.');
        setEstimates([]);
        return;
      }
      const start = new Date(appt.starts_at);
      setVisitLabel(
        `${appt.title || 'Visit'} · ${start.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
      );

      const res = await fetch(`/api/crm/appointments/${appointmentId}/estimates`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load estimates');
      }
      setEstimates(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
      setEstimates([]);
    } finally {
      setLoading(false);
    }
  }, [locationId, appointmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleNew = async () => {
    if (!locationId || !appointmentId) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/appointments/${appointmentId}/estimates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New estimate' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create');
      window.location.href = `/locations/${locationId}/appointments/${appointmentId}/estimates/${json.estimate.id}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create estimate');
    } finally {
      setCreating(false);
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
        href={`/locations/${locationId}/appointments`}
        className="inline-flex items-center text-sm mb-4 hover:underline"
        style={{ color: '#ED2725' }}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to appointments
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">Estimates</h1>
          <p className="text-gray-300 text-sm">{address}</p>
          <p className="text-gray-400 text-sm mt-1">{visitLabel}</p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          disabled={creating || !!error}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#ED2725] text-white font-semibold hover:bg-[#c21e1c] disabled:opacity-50"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          New estimate
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{error}</div>
      )}

      {estimates.length === 0 && !error ? (
        <div className="bg-white rounded-lg border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <FileSpreadsheet className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-600 mb-4">No estimates yet. Create one and add products from your pricing catalog.</p>
          <button
            type="button"
            onClick={handleNew}
            disabled={creating}
            className="px-4 py-2 rounded-lg bg-[#ED2725] text-white font-medium hover:bg-[#c21e1c] disabled:opacity-50"
          >
            Create estimate
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {estimates.map((e) => (
            <li key={e.id}>
              <Link
                href={`/locations/${locationId}/appointments/${appointmentId}/estimates/${e.id}`}
                className="block bg-white rounded-lg border p-4 hover:border-[#ED2725]/50 transition-colors"
                style={{ borderColor: '#e5e5e5' }}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <p className="font-semibold" style={{ color: '#2f2f2f' }}>
                      {e.title}
                    </p>
                    <p className="text-sm text-gray-500 capitalize">{e.status}</p>
                  </div>
                  <span className="text-xs text-gray-400 whitespace-nowrap">
                    {new Date(e.updated_at).toLocaleString()}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {customerId && (
        <p className="mt-6 text-sm text-gray-400">
          <Link href={`/customers/${customerId}/locations`} className="text-[#ED2725] hover:underline">
            Customer locations
          </Link>
        </p>
      )}
    </div>
  );
}
