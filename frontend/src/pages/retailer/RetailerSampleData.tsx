import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Loader2,
  Search,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { getApiErrorMessage, retailerApi, type RetailerSampleResponse } from '../../services/api';

const COLS = [
  { key: 'Date', label: 'Date / Day', sortable: true },
  { key: 'Store_ID', label: 'Store' },
  { key: 'Product_ID', label: 'Product ID', sortable: true },
  { key: 'Product_Name', label: 'Product', sortable: true },
  { key: 'Category', label: 'Category', sortable: true },
  { key: 'Unit', label: 'Unit' },
  { key: 'Number_of_Customers', label: 'Customers', align: 'right', sortable: true },
  { key: 'Opening_Stock', label: 'Opening', align: 'right' },
  { key: 'Purchased_Quantity', label: 'Purchased', align: 'right', sortable: true },
  { key: 'Actual_Demand', label: 'Demand', align: 'right', sortable: true },
  { key: 'Quantity_Sold', label: 'Sold', align: 'right', sortable: true },
  { key: 'Closing_Stock', label: 'Closing', align: 'right', sortable: true },
  { key: 'Waste_Quantity', label: 'Waste', align: 'right', sortable: true },
];

export function RetailerSampleData() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [storeId, setStoreId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('Date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RetailerSampleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await retailerApi.sampleData({
        search: debouncedSearch || undefined,
        category: category || undefined,
        store_id: storeId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: 25,
      });
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, storeId, startDate, endDate, sortBy, sortDir, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSort = (k: string) => {
    if (sortBy === k) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(k);
      setSortDir('desc');
    }
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grocery Retailer Sample Data"
        subtitle="Actual historical records from datasets/grocery/data/grocery.csv — server-side filtered, sorted, and paginated."
        action={
          <button
            type="button"
            onClick={() =>
              void retailerApi.downloadSampleCsv({
                search: debouncedSearch || undefined,
                category: category || undefined,
                store_id: storeId || undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
              })
            }
            className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Filtered CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs text-[#A5B4CC]">
            <Database className="w-4 h-4 text-[#C084FC]" /> Total Records
          </div>
          <p className="text-2xl font-bold text-[#F8FAFC] tabular-nums mt-1">
            {data ? data.total_records.toLocaleString() : '—'}
          </p>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs text-[#A5B4CC]">Unique Products</div>
          <p className="text-2xl font-bold text-[#C084FC] tabular-nums mt-1">
            {data ? data.unique_products : '—'}
          </p>
        </div>
        <div className="glass-card p-4">
          <div className="text-xs text-[#A5B4CC]">Matching Filters</div>
          <p className="text-2xl font-bold text-[#F8FAFC] tabular-nums mt-1">
            {data ? data.filtered_records.toLocaleString() : '—'}
          </p>
        </div>
      </div>

      <section className="glass-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#A5B4CC] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search PRD_001 or product name..."
              className="glass-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="md:col-span-2 glass-input px-3 py-2 text-sm bg-slate-900"
          >
            <option value="">All Categories</option>
            {(data?.categories ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={storeId}
            onChange={(e) => { setStoreId(e.target.value); setPage(1); }}
            className="md:col-span-2 glass-input px-3 py-2 text-sm bg-slate-900"
          >
            <option value="">All Stores</option>
            {(data?.stores ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="md:col-span-2 glass-input px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="md:col-span-2 glass-input px-3 py-2 text-sm"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-sm text-rose-200">{error}</div>
        )}

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs min-w-[1120px]">
            <thead className="bg-black/30 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
              <tr>
                {COLS.map((c) => (
                  <th key={c.key} className={`px-3 py-3 whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''}`}>
                    {c.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(c.key)}
                        className={`inline-flex items-center gap-1 hover:text-white cursor-pointer ${c.align === 'right' ? 'flex-row-reverse' : ''}`}
                      >
                        {c.label}
                        {sortBy === c.key ? (
                          sortDir === 'asc' ? <ArrowUp className="w-3 h-3 text-[#C084FC]" /> : <ArrowDown className="w-3 h-3 text-[#C084FC]" />
                        ) : <ArrowUpDown className="w-3 h-3 opacity-40" />}
                      </button>
                    ) : c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={COLS.length} className="px-4 py-12 text-center text-[#A5B4CC]">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#C084FC]" /> Loading grocery records...
                  </td>
                </tr>
              ) : !data || data.records.length === 0 ? (
                <tr>
                  <td colSpan={COLS.length} className="px-4 py-12 text-center text-[#A5B4CC]">No historical records available</td>
                </tr>
              ) : (
                data.records.map((r, i) => (
                  <tr key={`${r.Store_ID}-${r.Date}-${r.Product_ID}-${i}`} className="hover:bg-white/5">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="text-[#F8FAFC] tabular-nums">{r.Date}</div>
                      <div className="text-[10px] text-[#A5B4CC]">{r.Day}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[#A5B4CC] whitespace-nowrap">{r.Store_ID}</td>
                    <td className="px-3 py-2.5 font-mono text-[#C084FC] whitespace-nowrap">{r.Product_ID}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#F8FAFC] whitespace-nowrap">{r.Product_Name}</td>
                    <td className="px-3 py-2.5 text-[#A5B4CC] whitespace-nowrap">{r.Category}</td>
                    <td className="px-3 py-2.5 text-[#A5B4CC]">{r.Unit}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#A5B4CC]">{r.Number_of_Customers}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#A5B4CC]">{r.Opening_Stock}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#F8FAFC]">{r.Purchased_Quantity}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-[#C084FC]">{r.Actual_Demand}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-300">{r.Quantity_Sold}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#F8FAFC]">{r.Closing_Stock}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-300">{r.Waste_Quantity}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-[#A5B4CC]">
          <span>
            Page <strong className="text-[#F8FAFC]">{data?.page ?? 1}</strong> of{' '}
            <strong className="text-[#F8FAFC]">{Math.max(1, data?.total_pages ?? 1)}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!data || data.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-white/8 border border-white/12 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!data || data.page >= data.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg bg-white/8 border border-white/12 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
