'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  Search,
  Trash2,
  Save,
  Mail,
} from 'lucide-react';
import type { CrmEstimate, CrmEstimateLine } from '@/lib/crm-estimate-types';
import { estimateTotal } from '@/lib/crm-estimate-types';

interface CatalogRow {
  id: string;
  brand: string;
  model_number: string;
  cost: number;
  price_list_name: string;
  start_date: string;
}

export default function EstimateBuilderPage({
  params,
}: {
  params: Promise<{ id: string; appointmentId: string; estimateId: string }>;
}) {
  const [locationId, setLocationId] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [estimateId, setEstimateId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CrmEstimate | null>(null);
  const [lines, setLines] = useState<CrmEstimateLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<CatalogRow[]>([]);
  const [titleDraft, setTitleDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<string>('draft');
  const [savingMeta, setSavingMeta] = useState(false);
  const [emailing, setEmailing] = useState(false);

  useEffect(() => {
    params.then((p) => {
      setLocationId(p.id);
      setAppointmentId(p.appointmentId);
      setEstimateId(p.estimateId);
    });
  }, [params]);

  const load = useCallback(async () => {
    if (!estimateId || !appointmentId || !locationId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/estimates/${estimateId}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load estimate');
      const est = json.estimate as CrmEstimate;
      if (est.appointment_id !== appointmentId) {
        throw new Error('This estimate does not belong to this appointment.');
      }
      setEstimate(est);
      setLines(json.lines ?? []);
      setTitleDraft(est.title ?? '');
      setStatusDraft(est.status ?? 'draft');

      const apptRes = await fetch(`/api/crm/appointments/${appointmentId}`, { cache: 'no-store' });
      const apptJson = await apptRes.json();
      if (!apptRes.ok) throw new Error(apptJson.error || 'Appointment not found');
      if (apptJson.appointment.location_id !== locationId) {
        throw new Error('Appointment does not match this location.');
      }

      const locRes = await fetch(`/api/crm/locations/${locationId}`, { cache: 'no-store' });
      if (locRes.ok) {
        const loc = await locRes.json();
        setCustomerId(loc.customer_id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [estimateId, appointmentId, locationId]);

  useEffect(() => {
    load();
  }, [load]);

  const total = useMemo(() => estimateTotal(lines), [lines]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const q = searchQ.trim();
      if (q.length < 2) {
        setResults([]);
        return;
      }
      setSearching(true);
      try {
        const res = await fetch(
          `/api/crm/pricing-catalog?q=${encodeURIComponent(q)}&limit=30`,
          { cache: 'no-store' }
        );
        const json = await res.json();
        if (res.ok) setResults(json.data ?? []);
        else setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchQ]);

  const addLine = async (row: CatalogRow) => {
    if (!estimateId) return;
    setError(null);
    const res = await fetch(`/api/crm/estimates/${estimateId}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ catalog_id: row.id, quantity: 1 }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not add line');
      return;
    }
    setLines((prev) => [...prev, json.line]);
    setSearchQ('');
    setResults([]);
  };

  const updateQty = async (lineId: string, quantity: number) => {
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const res = await fetch(`/api/crm/estimate-lines/${lineId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Update failed');
      return;
    }
    setLines((prev) => prev.map((l) => (l.id === lineId ? json.line : l)));
  };

  const removeLine = async (lineId: string) => {
    if (!confirm('Remove this line?')) return;
    const res = await fetch(`/api/crm/estimate-lines/${lineId}`, { method: 'DELETE' });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || 'Delete failed');
      return;
    }
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const saveMeta = async () => {
    if (!estimateId) return;
    setSavingMeta(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/estimates/${estimateId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: titleDraft, status: statusDraft }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setEstimate(json.estimate);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSavingMeta(false);
    }
  };

  const emailPdfToCustomer = async () => {
    if (!estimateId) return;
    setEmailing(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/estimates/${estimateId}/email`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Email failed');
      if (json.estimate) {
        setEstimate(json.estimate);
        setStatusDraft(json.estimate.status ?? 'draft');
      }
      if (json.email?.sent === false) {
        const reason = json.email?.reason;
        const err = json.email?.error;
        if (reason === 'no_customer_email') {
          setError('Customer has no email on file — add one on the customer profile, then try again.');
        } else if (reason === 'resend_not_configured') {
          setError('Email is not configured (RESEND_API_KEY).');
        } else if (err) {
          setError(err);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Email failed');
    } finally {
      setEmailing(false);
    }
  };

  if (loading || !estimate) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-[#ED2725]" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <Link
        href={`/locations/${locationId ?? ''}/appointments/${appointmentId ?? estimate.appointment_id}/estimates`}
        className="inline-flex items-center text-sm mb-4 hover:underline"
        style={{ color: '#ED2725' }}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        All estimates for this appointment
      </Link>

      <div className="bg-white rounded-lg border p-4 md:p-6 mb-6" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex flex-col md:flex-row gap-4 md:items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Title
            </label>
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
          </div>
          <div className="w-full md:w-48">
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Status
            </label>
            <select
              value={statusDraft}
              onChange={(e) => setStatusDraft(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-gray-900 bg-white"
              style={{ borderColor: '#e5e5e5' }}
            >
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
            </select>
          </div>
          <button
            type="button"
            onClick={saveMeta}
            disabled={savingMeta}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 font-medium hover:bg-gray-200 disabled:opacity-50"
            style={{ color: '#2f2f2f' }}
          >
            {savingMeta ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
          <button
            type="button"
            onClick={emailPdfToCustomer}
            disabled={emailing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ED2725] text-white font-medium hover:bg-[#c21e1c] disabled:opacity-50"
            title="Email PDF to the customer (same as on create; use after adding lines)"
          >
            {emailing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            Email PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{error}</div>
      )}

      <div className="bg-white rounded-lg border p-4 md:p-6 mb-6" style={{ borderColor: '#e5e5e5' }}>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2" style={{ color: '#2f2f2f' }}>
          <Search className="w-5 h-5 text-[#ED2725]" />
          Add from catalog
        </h2>
        <p className="text-sm text-gray-600 mb-3">
          Search by brand, model number, or price list name (min. 2 characters).
        </p>
        <input
          type="search"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="e.g. Trane, 5TEM, TIER 2"
          className="w-full px-3 py-2 border rounded-lg text-gray-900 mb-3"
          style={{ borderColor: '#e5e5e5' }}
        />
        {searching && <p className="text-sm text-gray-500 mb-2">Searching…</p>}
        {results.length > 0 && (
          <ul className="max-h-60 overflow-y-auto border rounded-lg divide-y" style={{ borderColor: '#e5e5e5' }}>
            {results.map((r) => (
              <li key={r.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 hover:bg-gray-50">
                <div className="text-sm">
                  <span className="font-medium text-gray-900">{r.brand}</span>{' '}
                  <span className="text-gray-700">{r.model_number}</span>
                  <div className="text-xs text-gray-500 mt-0.5">{r.price_list_name}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold" style={{ color: '#ED2725' }}>
                    ${Number(r.cost).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => addLine(r)}
                    className="text-sm font-medium px-3 py-1 rounded bg-[#ED2725]/10 text-[#ED2725] hover:bg-[#ED2725]/20"
                  >
                    Add
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white rounded-lg border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
        <div className="px-4 py-3 border-b flex justify-between items-center" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
          <h2 className="font-semibold" style={{ color: '#2f2f2f' }}>
            Line items
          </h2>
          <span className="text-lg font-bold" style={{ color: '#ED2725' }}>
            Total: ${total.toFixed(2)}
          </span>
        </div>
        {lines.length === 0 ? (
          <p className="p-6 text-gray-500 text-sm">No lines yet. Search the catalog above.</p>
        ) : (
          <ul className="divide-y" style={{ borderColor: '#e5e5e5' }}>
            {lines.map((l) => (
              <li key={l.id} className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900">
                    {l.brand} · {l.model_number}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{l.price_list_name}</p>
                  <p className="text-sm text-gray-600 mt-1">
                    Unit cost: ${Number(l.unit_cost).toFixed(2)} ×{' '}
                    <input
                      type="number"
                      min={0.01}
                      step={0.01}
                      defaultValue={String(l.quantity)}
                      key={`${l.id}-${l.quantity}`}
                      onBlur={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v > 0 && v !== Number(l.quantity)) {
                          updateQty(l.id, v);
                        }
                      }}
                      className="w-20 px-2 py-0.5 border rounded text-gray-900 inline"
                      style={{ borderColor: '#e5e5e5' }}
                    />{' '}
                    = <strong>${(Number(l.quantity) * Number(l.unit_cost)).toFixed(2)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(l.id)}
                  className="p-2 text-gray-500 hover:text-red-600"
                  title="Remove line"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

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
