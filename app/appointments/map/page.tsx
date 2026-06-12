'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronLeft, ChevronRight, Loader2, MapPin } from 'lucide-react';
import type { CalendarAppointmentRow } from '@/lib/crm-calendar-types';
import { dayRangeIsoLocal, formatDateKeyLocal } from '@/lib/calendar-utils';
import {
  APPOINTMENT_JOB_TYPE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  CRM_APPOINTMENT_JOB_TYPES,
  CRM_APPOINTMENT_STATUSES,
  type CrmAppointmentJobType,
  type CrmAppointmentStatus,
} from '@/lib/crm-appointment-types';

const MAP_SCRIPT_ID = 'google-maps-js';

function formatAddress(loc: NonNullable<CalendarAppointmentRow['location']>): string {
  const line = [loc.street, [loc.city, loc.state, loc.zip].filter(Boolean).join(', ')].filter(Boolean);
  return line.join(', ') || '';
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

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.google?.maps) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(MAP_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing?.dataset.loaded === '1') {
      const t = setInterval(() => {
        if (window.google?.maps) {
          clearInterval(t);
          resolve();
        }
      }, 50);
      setTimeout(() => {
        clearInterval(t);
        if (window.google?.maps) resolve();
        else reject(new Error('Google Maps load timeout'));
      }, 15000);
      return;
    }

    const s = document.createElement('script');
    s.id = MAP_SCRIPT_ID;
    s.async = true;
    s.defer = true;
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    s.onerror = () => reject(new Error('Failed to load Google Maps script'));
    s.onload = () => {
      s.dataset.loaded = '1';
      resolve();
    };
    document.head.appendChild(s);
  });
}

/** Small offset so stacked pins at one address are visible */
function jitterPosition(lat: number, lng: number, index: number, totalAtSpot: number): google.maps.LatLngLiteral {
  if (totalAtSpot <= 1) return { lat, lng };
  const angle = (2 * Math.PI * index) / totalAtSpot;
  const meters = 28;
  const dLat = (meters / 111_320) * Math.cos(angle);
  const dLng = (meters / (111_320 * Math.cos((lat * Math.PI) / 180))) * Math.sin(angle);
  return { lat: lat + dLat, lng: lng + dLng };
}

export default function AppointmentsMapPage() {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

  const [selectedDate, setSelectedDate] = useState(() => formatDateKeyLocal(new Date()));
  const selectedDay = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDate]);

  const [events, setEvents] = useState<CalendarAppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [geocodeProgress, setGeocodeProgress] = useState<string | null>(null);

  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = dayRangeIsoLocal(selectedDay);
      const res = await fetch(
        `/api/crm/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load appointments');
      const rows = (json.data ?? []) as CalendarAppointmentRow[];
      const dayKey = formatDateKeyLocal(selectedDay);
      const forDay = rows.filter((e) => formatDateKeyLocal(new Date(e.starts_at)) === dayKey);
      forDay.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
      setEvents(forDay);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDay]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (!apiKey || !mapElRef.current || loading) return;

    let cancelled = false;

    (async () => {
      setMapError(null);
      setGeocodeProgress(null);
      try {
        await loadGoogleMaps(apiKey);
      } catch (e) {
        if (!cancelled) setMapError(e instanceof Error ? e.message : 'Map failed to load');
        return;
      }
      if (cancelled || !mapElRef.current) return;

      const geocoder = new google.maps.Geocoder();
      const bounds = new google.maps.LatLngBounds();

      const withAddress = events.filter((e) => e.location && formatAddress(e.location).length > 0);
      if (withAddress.length === 0) {
        if (!mapRef.current) {
          mapRef.current = new google.maps.Map(mapElRef.current, {
            center: { lat: 38.25, lng: -85.75 },
            zoom: 9,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
          });
        }
        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current = [];
        return;
      }

      const addressCounts = new Map<string, number>();
      for (const e of withAddress) {
        const a = formatAddress(e.location!);
        addressCounts.set(a, (addressCounts.get(a) ?? 0) + 1);
      }
      const addressIndex = new Map<string, number>();

      const coords: { event: CalendarAppointmentRow; lat: number; lng: number }[] = [];

      for (let i = 0; i < withAddress.length; i++) {
        const e = withAddress[i];
        const address = formatAddress(e.location!);
        if (cancelled) return;
        setGeocodeProgress(`Locating ${i + 1} of ${withAddress.length}…`);

        const idx = addressIndex.get(address) ?? 0;
        addressIndex.set(address, idx + 1);
        const totalAt = addressCounts.get(address) ?? 1;

        const geocoded = await new Promise<google.maps.LatLngLiteral | null>((resolve) => {
          geocoder.geocode({ address }, (results, status) => {
            if (status !== 'OK' || !results?.[0]?.geometry?.location) {
              console.warn('[map] geocode failed', address, status);
              resolve(null);
              return;
            }
            const loc = results[0].geometry.location;
            resolve({ lat: loc.lat(), lng: loc.lng() });
          });
        });
        if (!geocoded) continue;
        const pos = jitterPosition(geocoded.lat, geocoded.lng, idx, totalAt);
        coords.push({ event: e, lat: pos.lat, lng: pos.lng });
        bounds.extend(pos);
        await new Promise((r) => setTimeout(r, 220));
      }

      if (cancelled) return;
      setGeocodeProgress(null);

      if (!mapElRef.current) return;

      if (!mapRef.current) {
        mapRef.current = new google.maps.Map(mapElRef.current, {
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
      }

      const map = mapRef.current;
      markersRef.current.forEach((m) => m.setMap(null));
      markersRef.current = [];

      if (!infoWindowRef.current) {
        infoWindowRef.current = new google.maps.InfoWindow();
      }
      const iw = infoWindowRef.current;

      for (const { event: ev, lat, lng } of coords) {
        const loc = ev.location!;
        const customer = loc.customer?.full_name ?? 'Customer';
        const marker = new google.maps.Marker({
          map,
          position: { lat, lng },
          title: `${customer} — ${timeLabel(ev.starts_at)}`,
        });
        markersRef.current.push(marker);

        const html = `
          <div style="font-family: system-ui, sans-serif; max-width: 260px; padding: 4px;">
            <div style="font-weight: 600; margin-bottom: 6px;">${customer}</div>
            <div style="font-size: 13px; color: #333;">${timeLabel(ev.starts_at)}</div>
            <div style="font-size: 12px; color: #555; margin-top: 4px;">${jobLabel(ev.job_type)} · ${statusLabel(ev.status)}</div>
            <div style="font-size: 12px; color: #666; margin-top: 6px;">${formatAddress(loc)}</div>
            ${ev.title && ev.title !== 'Service appointment' ? `<div style="font-size: 12px; margin-top: 4px;">${ev.title}</div>` : ''}
          </div>
        `;
        marker.addListener('click', () => {
          iw.setContent(html);
          iw.open({ map, anchor: marker });
        });
      }

      if (coords.length > 0) {
        map.fitBounds(bounds, 48);
        google.maps.event.addListenerOnce(map, 'idle', () => {
          if (map.getZoom()! > 15) map.setZoom(15);
        });
      } else {
        map.setCenter({ lat: 38.25, lng: -85.75 });
        map.setZoom(9);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiKey, events, loading]);

  const shiftDay = (delta: number) => {
    const d = new Date(selectedDay);
    d.setDate(d.getDate() + delta);
    setSelectedDate(formatDateKeyLocal(d));
  };

  const dayLabel = selectedDay.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="w-6 h-6" style={{ color: '#ED2725' }} />
            <h1 className="text-2xl md:text-3xl font-bold text-white">Appointments map</h1>
          </div>
          <p className="text-gray-300 text-sm md:text-base">
            Pick a day to plot every visit on a map (addresses are geocoded with Google).
          </p>
        </div>
        <Link
          href="/appointments"
          className="text-sm font-medium shrink-0 px-4 py-2 rounded-lg border border-gray-500 text-white hover:bg-white/10"
        >
          ← Calendar view
        </Link>
      </div>

      {!apiKey && (
        <div className="mb-4 rounded-lg border border-amber-600/50 bg-amber-950/40 p-4 text-amber-100 text-sm">
          <p className="font-semibold mb-1">Google Maps API key missing</p>
          <p className="opacity-90">
            Add <code className="text-amber-50">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to <code className="text-amber-50">.env.local</code>,
            enable <strong>Maps JavaScript API</strong> and <strong>Geocoding API</strong> for that key in Google Cloud Console, then restart{' '}
            <code className="text-amber-50">npm run dev</code>.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button
          type="button"
          onClick={() => shiftDay(-1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-500 px-3 py-2 text-sm text-white hover:bg-white/10"
          aria-label="Previous day"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev day
        </button>
        <label className="inline-flex items-center gap-2 rounded-lg border border-gray-500 bg-[#3a3a3a] px-3 py-2 text-sm text-white">
          <Calendar className="w-4 h-4 text-gray-400" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-transparent border-0 text-white focus:outline-none focus:ring-0"
          />
        </label>
        <button
          type="button"
          onClick={() => shiftDay(1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-500 px-3 py-2 text-sm text-white hover:bg-white/10"
          aria-label="Next day"
        >
          Next day
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setSelectedDate(formatDateKeyLocal(new Date()))}
          className="rounded-lg border border-gray-500 px-3 py-2 text-sm text-white hover:bg-white/10"
        >
          Today
        </button>
        <span className="text-gray-400 text-sm w-full sm:w-auto">{dayLabel}</span>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-red-100 text-sm">{error}</div>
      )}
      {mapError && (
        <div className="mb-4 rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-red-100 text-sm">{mapError}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        <section className="rounded-xl border border-gray-600 bg-[#3a3a3a] p-4 max-h-[70vh] overflow-y-auto order-2 lg:order-1">
          <h2 className="text-lg font-semibold text-white mb-3">
            {loading ? 'Loading…' : `${events.length} appointment${events.length === 1 ? '' : 's'}`}
          </h2>
          {loading ? (
            <div className="flex items-center gap-2 text-gray-400 py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : events.length === 0 ? (
            <p className="text-gray-400 text-sm">No appointments on this day.</p>
          ) : (
            <ul className="space-y-3">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-lg border border-gray-600 bg-[#2f2f2f] p-3 text-sm text-gray-200"
                >
                  <div className="font-medium text-white">
                    {ev.location?.customer?.full_name ?? 'Customer'}
                  </div>
                  <div className="text-gray-300 mt-1">{timeLabel(ev.starts_at)}</div>
                  <div className="text-gray-400 text-xs mt-1">
                    {jobLabel(ev.job_type)} · {statusLabel(ev.status)}
                  </div>
                  {ev.location && (
                    <div className="text-gray-500 text-xs mt-2">{formatAddress(ev.location)}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="order-1 lg:order-2 min-h-[320px] lg:min-h-[560px]">
          <div
            ref={mapElRef}
            className="w-full h-[min(70vh,560px)] rounded-xl border border-gray-600 overflow-hidden bg-[#2a2a2a]"
            role="application"
            aria-label="Map of appointments"
          />
          {geocodeProgress && (
            <p className="text-xs text-gray-400 mt-2 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              {geocodeProgress}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
