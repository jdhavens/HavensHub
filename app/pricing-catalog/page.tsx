'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  Package,
  Plus,
  Search,
} from 'lucide-react';

type CatalogListRow = {
  id: string;
  brand: string;
  model_number: string;
  cost: number;
  price_list_name: string;
  start_date: string;
  created_at?: string;
  updated_at?: string;
};

type ListSortKey =
  | 'brand'
  | 'model_number'
  | 'cost'
  | 'price_list_name'
  | 'start_date'
  | 'updated_at'
  | 'created_at';

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultDirForColumn(col: ListSortKey): 'asc' | 'desc' {
  if (col === 'cost' || col === 'start_date' || col === 'created_at' || col === 'updated_at') return 'desc';
  return 'asc';
}

function formatShortDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function PricingCatalogPage() {
  const [rows, setRows] = useState<CatalogListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortKey, setSortKey] = useState<ListSortKey>('updated_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [brand, setBrand] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [cost, setCost] = useState('');
  const [priceListName, setPriceListName] = useState('');
  const [startDate, setStartDate] = useState(todayIsoDate);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  /** Reset to first page when filters / sort / page size change (layout so fetch sees page 1) */
  useLayoutEffect(() => {
    setPage(1);
  }, [debouncedSearch, sortKey, sortDir, pageSize]);

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const params = new URLSearchParams({
        list: '1',
        sort: sortKey,
        order: sortDir,
        page: String(page),
        page_size: String(pageSize),
      });
      if (debouncedSearch.length >= 1) {
        params.set('q', debouncedSearch);
      }
      const res = await fetch(`/api/crm/pricing-catalog?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load catalog');
      setRows(json.data ?? []);
      const t = typeof json.total === 'number' ? json.total : 0;
      const tp = typeof json.total_pages === 'number' ? json.total_pages : 1;
      setTotal(t);
      setTotalPages(Math.max(1, tp));
    } catch (e) {
      setListError(e instanceof Error ? e.message : 'Failed to load');
      setRows([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sortKey, sortDir, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  /** If current page is past last page (e.g. after delete), jump back */
  useEffect(() => {
    if (totalPages >= 1 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const handleSortClick = (col: ListSortKey) => {
    if (sortKey === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col);
      setSortDir(defaultDirForColumn(col));
    }
  };

  const SortHeader = ({
    column,
    label,
    className = '',
    align = 'left',
  }: {
    column: ListSortKey;
    label: string;
    className?: string;
    align?: 'left' | 'right';
  }) => {
    const active = sortKey === column;
    return (
      <th className={`py-2 pr-3 font-medium ${className}`}>
        <button
          type="button"
          onClick={() => handleSortClick(column)}
          className={`inline-flex items-center gap-1 rounded px-1 py-0.5 -mx-1 text-left hover:bg-white/10 focus:outline-none focus:ring-1 focus:ring-[#ED2725] ${
            align === 'right' ? 'w-full justify-end' : ''
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortDir === 'asc' ? (
              <ChevronUp className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
            )
          ) : (
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden />
          )}
        </button>
      </th>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      const costNum = parseFloat(cost);
      const res = await fetch('/api/crm/pricing-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand,
          model_number: modelNumber,
          cost: costNum,
          price_list_name: priceListName,
          start_date: startDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setSuccess('Item added to catalog.');
      setModelNumber('');
      setCost('');
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const searchActive = debouncedSearch.length >= 1;

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 md:mb-8 flex items-start gap-3">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: 'rgba(237, 39, 37, 0.15)' }}
        >
          <Package className="h-6 w-6" style={{ color: '#ED2725' }} />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">Pricing catalog</h1>
          <p className="text-gray-300 text-sm md:text-base">
            Add equipment rows manually. Imports still work via CSV (
            <code className="text-gray-400">npm run pricing:upsert</code>). Each row is unique by brand,
            model, price list name, and start date.
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-600 bg-[#3a3a3a] p-5 md:p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Plus className="h-5 w-5" style={{ color: '#ED2725' }} />
            Add catalog item
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Brand</label>
              <input
                required
                className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] px-3 py-2 text-white placeholder-gray-500 focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Trane"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Model number</label>
              <input
                required
                className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] px-3 py-2 text-white placeholder-gray-500 focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                placeholder="Manufacturer SKU"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Cost</label>
              <input
                required
                type="number"
                min={0}
                step="0.0001"
                className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] px-3 py-2 text-white placeholder-gray-500 focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Price list name</label>
              <input
                required
                className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] px-3 py-2 text-white placeholder-gray-500 focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                value={priceListName}
                onChange={(e) => setPriceListName(e.target.value)}
                placeholder="e.g. 2025 MKT GRP 6 - TIER 2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Start date</label>
              <input
                required
                type="date"
                className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] px-3 py-2 text-white focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            {formError && (
              <p className="text-sm text-red-400" role="alert">
                {formError}
              </p>
            )}
            {success && (
              <p className="text-sm text-green-400" role="status">
                {success}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-medium text-white disabled:opacity-50"
              style={{ backgroundColor: '#ED2725' }}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add to catalog
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-gray-600 bg-[#3a3a3a] p-5 md:p-6 min-h-[320px] flex flex-col">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <h2 className="text-lg font-semibold text-white shrink-0">Catalog items</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[12rem]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 pointer-events-none" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search brand, model, price list…"
                  className="w-full rounded-lg border border-gray-500 bg-[#2f2f2f] py-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                  aria-label="Search catalog"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-400 whitespace-nowrap">
                <span className="hidden sm:inline">Per page</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-gray-500 bg-[#2f2f2f] px-2 py-1.5 text-sm text-white focus:border-[#ED2725] focus:outline-none focus:ring-1 focus:ring-[#ED2725]"
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => load()}
                className="text-sm text-gray-400 hover:text-white whitespace-nowrap px-2 py-2"
              >
                Refresh
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-500 mb-3">
            Click column headers to sort. Search matches brand, model number, or price list name.
          </p>
          {!loading && !listError && (
            <p className="text-xs text-gray-400 mb-3">
              Showing {rangeStart}–{rangeEnd} of {total}
              {searchActive ? ` (filtered)` : ''}
            </p>
          )}
          {listError && (
            <p className="text-sm text-red-400 mb-3" role="alert">
              {listError}
            </p>
          )}
          {loading ? (
            <div className="flex flex-1 items-center justify-center py-16 text-gray-400">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : rows.length === 0 && !listError ? (
            <p className="text-gray-400 text-sm">
              {searchActive ? `No matches for “${debouncedSearch}”.` : 'No rows yet. Add one or import from CSV.'}
            </p>
          ) : rows.length === 0 ? null : (
            <div className="overflow-x-auto -mx-1 flex-1">
              <table className="w-full text-sm text-left text-gray-200">
                <thead>
                  <tr className="border-b border-gray-600 text-gray-400">
                    <SortHeader column="brand" label="Brand" />
                    <SortHeader column="model_number" label="Model" />
                    <SortHeader column="cost" label="Cost" align="right" className="text-right" />
                    <SortHeader column="price_list_name" label="Price list" className="hidden md:table-cell" />
                    <SortHeader column="start_date" label="Start" className="hidden lg:table-cell" />
                    <SortHeader column="updated_at" label="Updated" className="hidden xl:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-gray-700/80">
                      <td className="py-2 pr-3 align-top">{r.brand}</td>
                      <td className="py-2 pr-3 align-top font-mono text-xs">{r.model_number}</td>
                      <td className="py-2 pr-3 align-top text-right tabular-nums">
                        {Number(r.cost).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}
                      </td>
                      <td
                        className="py-2 align-top hidden md:table-cell max-w-[14rem] truncate"
                        title={r.price_list_name}
                      >
                        {r.price_list_name}
                      </td>
                      <td className="py-2 align-top hidden lg:table-cell text-gray-300 whitespace-nowrap">
                        {r.start_date}
                      </td>
                      <td className="py-2 align-top hidden xl:table-cell text-gray-400 text-xs whitespace-nowrap">
                        {formatShortDate(r.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && !listError && total > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-600 pt-4">
              <p className="text-sm text-gray-400">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={page <= 1}
                  className="rounded-lg border border-gray-500 px-2 py-1.5 text-sm text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  First
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-500 px-2 py-1.5 text-sm text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-500 px-2 py-1.5 text-sm text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent"
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={page >= totalPages}
                  className="rounded-lg border border-gray-500 px-2 py-1.5 text-sm text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
