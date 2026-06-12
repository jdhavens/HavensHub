'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Loader2, MapPin, Calendar as CalendarIcon } from 'lucide-react';
import type { CalendarAppointmentRow } from '@/lib/crm-calendar-types';
import { buildCalendarMonth, formatDateKeyLocal, monthRangeIsoLocal } from '@/lib/calendar-utils';
import {
  APPOINTMENT_JOB_TYPE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  CRM_APPOINTMENT_JOB_TYPES,
  CRM_APPOINTMENT_STATUSES,
  type CrmAppointmentJobType,
  type CrmAppointmentStatus,
} from '@/lib/crm-appointment-types';

/** Narrow screens: short weekday + title for accessibility */
const WEEKDAYS_NARROW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

function groupByDay(events: CalendarAppointmentRow[]): Map<string, CalendarAppointmentRow[]> {
  const m = new Map<string, CalendarAppointmentRow[]>();
  for (const e of events) {
    const key = formatDateKeyLocal(new Date(e.starts_at));
    if (!m.has(key)) m.set(key, []);
    m.get(key)!.push(e);
  }
  for (const [, arr] of m) {
    arr.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  }
  return m;
}

export default function AppointmentsCalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [events, setEvents] = useState<CalendarAppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(formatDateKeyLocal(now));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = monthRangeIsoLocal(year, monthIndex);
      const res = await fetch(`/api/crm/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load');
      setEvents(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [year, monthIndex]);

  useEffect(() => {
    load();
  }, [load]);

  const byDay = useMemo(() => groupByDay(events), [events]);
  const cells = useMemo(() => buildCalendarMonth(year, monthIndex), [year, monthIndex]);

  const monthLabel = new Date(year, monthIndex, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const goPrev = () => {
    if (monthIndex === 0) {
      setMonthIndex(11);
      setYear((y) => y - 1);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const goNext = () => {
    if (monthIndex === 11) {
      setMonthIndex(0);
      setYear((y) => y + 1);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setYear(t.getFullYear());
    setMonthIndex(t.getMonth());
    setSelectedKey(formatDateKeyLocal(t));
  };

  const selectedEvents = selectedKey ? byDay.get(selectedKey) ?? [] : [];

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-3 sm:px-6 md:px-8 pb-24 md:pb-8">
      <div className="flex flex-col gap-4 mb-5 sm:mb-6">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white flex items-center gap-2 flex-wrap">
            <CalendarIcon className="w-7 h-7 sm:w-8 sm:h-8 text-[#ED2725] flex-shrink-0" />
            Appointments
          </h1>
          <p className="text-gray-300 text-xs sm:text-sm mt-1">
            All locations — tap a day for details (scroll calendar sideways on small screens)
          </p>
          <Link
            href="/appointments/map"
            className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-white hover:underline"
            style={{ color: '#ED2725' }}
          >
            <MapPin className="w-4 h-4" />
            Day map (Google)
          </Link>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
          <button
            type="button"
            onClick={goToday}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/10 text-white hover:bg-white/20 border border-white/20 active:scale-[0.98] transition-transform"
          >
            Today
          </button>
          <div className="flex items-stretch rounded-xl border border-white/20 bg-white/5 min-h-[44px] w-full sm:w-auto">
            <button
              type="button"
              onClick={goPrev}
              className="min-w-[48px] flex items-center justify-center text-white hover:bg-white/10 active:bg-white/15 rounded-l-xl touch-manipulation"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="flex-1 flex items-center justify-center px-2 sm:px-4 py-2 text-white font-semibold text-sm sm:text-base text-center leading-tight">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={goNext}
              className="min-w-[48px] flex items-center justify-center text-white hover:bg-white/10 active:bg-white/15 rounded-r-xl touch-manipulation"
              aria-label="Next month"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-[#ED2725]" />
        </div>
      ) : (
        <>
          {/* Horizontal scroll on small screens keeps day cells readable */}
          <div className="rounded-xl border shadow-sm bg-white overflow-hidden -mx-3 sm:mx-0" style={{ borderColor: '#e5e5e5' }}>
            <div className="overflow-x-auto overscroll-x-contain touch-pan-x [scrollbar-width:thin]">
              <div className="min-w-[520px] sm:min-w-0 sm:w-full">
                <div className="grid grid-cols-7 border-b" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
                  {WEEKDAYS.map((d, idx) => (
                    <div
                      key={d}
                      className="py-2 sm:py-2.5 text-center font-semibold text-gray-500 uppercase tracking-wide px-0.5"
                      title={d}
                    >
                      <span className="sm:hidden text-[11px]">{WEEKDAYS_NARROW[idx]}</span>
                      <span className="hidden sm:inline text-xs">{d}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map(({ date, inCurrentMonth }, i) => {
                    const key = formatDateKeyLocal(date);
                    const dayEvents = byDay.get(key) ?? [];
                    const isSelected = selectedKey === key;
                    const isToday = key === formatDateKeyLocal(new Date());

                    return (
                      <div
                        key={`${key}-${i}`}
                        className={[
                          'min-h-[4.25rem] sm:min-h-[5.5rem] md:min-h-[7.5rem] border-b border-r flex flex-col p-1 sm:p-1.5 md:p-2 text-left transition-colors',
                          inCurrentMonth ? 'bg-white' : 'bg-gray-50/80',
                          isSelected ? 'ring-2 ring-inset ring-[#ED2725] z-10 bg-red-50/20' : '',
                        ].join(' ')}
                        style={{ borderColor: '#e5e5e5' }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedKey(key)}
                          className="w-full rounded-lg -m-0.5 p-0.5 text-left hover:bg-red-50/40 active:bg-red-50/60 touch-manipulation"
                          aria-label={`Select ${key}`}
                        >
                          <div className="flex items-center justify-between gap-0.5 mb-0.5 sm:mb-1">
                            <span
                              className={`text-xs sm:text-sm font-semibold min-w-[1.75rem] h-7 sm:h-8 flex items-center justify-center rounded-full ${
                                isToday ? 'bg-[#ED2725] text-white' : inCurrentMonth ? 'text-gray-900' : 'text-gray-400'
                              }`}
                            >
                              {date.getDate()}
                            </span>
                            {dayEvents.length > 0 && (
                              <span className="text-[10px] sm:text-xs font-bold text-[#ED2725] tabular-nums">
                                {dayEvents.length}
                              </span>
                            )}
                          </div>
                        </button>
                        {/* Mobile: tappable rows → appointment detail */}
                        {dayEvents.length > 0 && (
                          <div className="flex md:hidden flex-col gap-0.5 mt-0.5 min-w-0">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <Link
                                key={ev.id}
                                href={`/appointments/${ev.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] leading-tight px-1 py-1 rounded truncate bg-[#ED2725] text-white font-medium hover:bg-[#c21e1c] active:opacity-90"
                                title={ev.title}
                              >
                                {new Date(ev.starts_at).toLocaleTimeString(undefined, {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}{' '}
                                {ev.title}
                              </Link>
                            ))}
                            {dayEvents.length > 3 && (
                              <span className="text-[9px] text-gray-500 pl-1">+{dayEvents.length - 3} more below</span>
                            )}
                          </div>
                        )}
                        {/* md+: link chips */}
                        <ul className="hidden md:block space-y-0.5 max-h-[4.5rem] lg:max-h-[5.25rem] overflow-y-auto overscroll-y-contain flex-1 min-h-0">
                          {dayEvents.slice(0, 4).map((ev) => (
                            <li key={ev.id} className="min-w-0">
                              <Link
                                href={`/appointments/${ev.id}`}
                                className="block text-[10px] lg:text-xs leading-tight px-1 py-0.5 rounded truncate hover:opacity-90"
                                style={{ backgroundColor: '#ED2725', color: '#fff' }}
                                title={ev.title}
                              >
                                {new Date(ev.starts_at).toLocaleTimeString(undefined, {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}{' '}
                                {ev.title}
                              </Link>
                            </li>
                          ))}
                          {dayEvents.length > 4 && (
                            <li className="text-[10px] text-gray-500 pl-1">+{dayEvents.length - 4} more</li>
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 bg-white rounded-xl border p-4 sm:p-5 md:p-6" style={{ borderColor: '#e5e5e5' }}>
            <h2 className="text-base sm:text-lg font-semibold mb-3 pr-1" style={{ color: '#2f2f2f' }}>
              {selectedKey
                ? new Date(selectedKey + 'T12:00:00').toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Select a day'}
            </h2>
            {selectedEvents.length === 0 ? (
              <p className="text-gray-500 text-sm">No appointments on this day.</p>
            ) : (
              <ul className="space-y-3 sm:space-y-4">
                {selectedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="border rounded-xl overflow-hidden flex flex-col"
                    style={{ borderColor: '#e5e5e5' }}
                  >
                    <Link
                      href={`/appointments/${ev.id}`}
                      className="block p-3 sm:p-4 hover:bg-red-50/30 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ED2725]"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-900 text-base sm:text-[1.05rem] break-words">
                          {ev.title}
                        </span>
                        <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700 shrink-0">
                          {statusLabel(ev.status)}
                        </span>
                        <span className="text-xs px-2 py-1 rounded-full bg-red-50 text-[#c21e1c] shrink-0">
                          {jobLabel(ev.job_type)}
                        </span>
                        <span className="text-xs font-semibold text-[#ED2725] ml-auto">View details →</span>
                      </div>
                      <p className="text-sm text-gray-700">
                        {new Date(ev.starts_at).toLocaleString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                        {ev.ends_at
                          ? ` – ${new Date(ev.ends_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
                          : ''}
                      </p>
                      {ev.location && (
                        <>
                          <p className="text-sm text-gray-800 mt-2 font-medium break-words">
                            {ev.location.customer?.full_name ?? 'Customer'}
                          </p>
                          <p className="text-xs sm:text-sm text-gray-500 flex items-start gap-1.5 mt-1">
                            <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
                            <span className="break-words">{formatAddress(ev.location)}</span>
                          </p>
                        </>
                      )}
                      {ev.notes && <p className="text-xs text-gray-500 mt-2 line-clamp-3">{ev.notes}</p>}
                    </Link>
                    {ev.location && (
                      <div className="flex flex-col sm:flex-row gap-2 px-3 py-2.5 sm:px-4 border-t bg-gray-50/80" style={{ borderColor: '#e5e5e5' }}>
                        <Link
                          href={`/locations/${ev.location.id}/appointments`}
                          className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 text-sm font-semibold text-[#ED2725] hover:underline rounded-lg"
                        >
                          Location appointments
                        </Link>
                        {ev.location.customer && (
                          <Link
                            href={`/customers/${ev.location.customer.id}/locations`}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 text-sm text-gray-600 hover:text-[#ED2725] hover:underline rounded-lg"
                          >
                            Customer locations
                          </Link>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
