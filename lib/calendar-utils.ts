/** Local calendar date key YYYY-MM-DD (no timezone shift for bucketing) */
export function formatDateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Build cells for a month grid (Sun–Sat), including leading/trailing days from adjacent months */
export function buildCalendarMonth(year: number, monthIndex: number): { date: Date; inCurrentMonth: boolean }[] {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const startPad = first.getDay();
  const daysInMonth = last.getDate();
  const cells: { date: Date; inCurrentMonth: boolean }[] = [];

  const prevMonthLastDate = new Date(year, monthIndex, 0).getDate();
  for (let i = startPad - 1; i >= 0; i--) {
    const day = prevMonthLastDate - i;
    cells.push({ date: new Date(year, monthIndex - 1, day), inCurrentMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, monthIndex, d), inCurrentMonth: true });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ date: new Date(year, monthIndex + 1, nextDay), inCurrentMonth: false });
    nextDay += 1;
  }

  return cells;
}

export function monthRangeIsoLocal(year: number, monthIndex: number): { from: string; to: string } {
  const start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

/** Single calendar day in local time → ISO range for CRM appointments API */
export function dayRangeIsoLocal(d: Date): { from: string; to: string } {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}
