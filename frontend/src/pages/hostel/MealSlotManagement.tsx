import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Database,
  FilterX,
  Loader2,
  Search,
  Utensils,
} from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import {
  getApiErrorMessage,
  hostelApi,
  type HostelMealHistoryResponse,
} from '../../services/api';

interface MealSlotManagementProps {
  slot: 'Breakfast' | 'Lunch' | 'Dinner';
  isLiveWorkspace?: boolean;
}

const COLUMNS: Array<{
  key: string;
  label: string;
  align?: 'left' | 'right';
  sortable?: boolean;
}> = [
  { key: 'Date', label: 'Date / Day', sortable: true },
  { key: 'Business_ID', label: 'Hotel ID', sortable: true },
  { key: 'Food_Item', label: 'Food Item', sortable: true },
  { key: 'Meal_Type', label: 'Meal Type' },
  { key: 'Room_Occupancy_Rate', label: 'Rooms (Occ%)', align: 'right', sortable: true },
  { key: 'Expected_Meal_Participants', label: 'Exp. Guests', align: 'right', sortable: true },
  { key: 'Actual_Meal_Participants', label: 'Actual Guests', align: 'right', sortable: true },
  { key: 'Actual_Demand', label: 'Actual Demand', align: 'right', sortable: true },
  { key: 'Portions_Prepared', label: 'Prepared', align: 'right', sortable: true },
  { key: 'Portions_Served', label: 'Served', align: 'right', sortable: true },
  { key: 'Leftover_Portions', label: 'Leftover', align: 'right', sortable: true },
  { key: 'Waste_Portions', label: 'Waste', align: 'right', sortable: true },
];

export function MealSlotManagement({ slot }: MealSlotManagementProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [sortBy, setSortBy] = useState('Date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [data, setData] = useState<HostelMealHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reset filters cleanly when switching between Breakfast / Lunch / Dinner
  useEffect(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
    setBusinessId('');
    setSortBy('Date');
    setSortDir('desc');
    setPage(1);
  }, [slot]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await hostelApi.getMealHistory(slot, {
        search: debouncedSearch || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        business_id: businessId || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to load ${slot} historical records.`));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slot, debouncedSearch, startDate, endDate, businessId, sortBy, sortDir, page, pageSize]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSort = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir(colKey === 'Food_Item' || colKey === 'Business_ID' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
    setBusinessId('');
    setPage(1);
  };

  const hasFilters = Boolean(debouncedSearch || startDate || endDate || businessId);
  const startRow = data && data.filtered_records > 0 ? (data.page - 1) * data.page_size + 1 : 0;
  const endRow = data ? Math.min(data.filtered_records, data.page * data.page_size) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${slot} Management`}
        subtitle={`Actual historical ${slot} records filtered strictly by Meal_Type = "${slot}" from the Hostel / Hotel dataset (server-side paginated).`}
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs text-[#A5B4CC]">
            <Database className="w-4 h-4 text-[#60A5FA]" />
            Total {slot} Records
          </div>
          <p className="text-2xl font-bold text-[#F8FAFC] tabular-nums mt-1">
            {data ? data.total_meal_records.toLocaleString() : '—'}
          </p>
          <p className="text-[11px] text-[#A5B4CC] mt-0.5 truncate">
            {data?.source ?? 'datasets/hotel/data/hotel.csv'}
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs text-[#A5B4CC]">
            <Search className="w-4 h-4 text-[#60A5FA]" />
            Matching Filters
          </div>
          <p className="text-2xl font-bold text-[#60A5FA] tabular-nums mt-1">
            {data ? data.filtered_records.toLocaleString() : '—'}
          </p>
          <p className="text-[11px] text-[#A5B4CC] mt-0.5">
            {hasFilters ? 'Filtered subset' : `All ${slot} entries`}
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs text-[#A5B4CC]">
            <Utensils className="w-4 h-4 text-[#60A5FA]" />
            Unique Food Items
          </div>
          <p className="text-2xl font-bold text-[#F8FAFC] tabular-nums mt-1">
            {data ? data.unique_food_items_count : '—'}
          </p>
          <p className="text-[11px] text-[#A5B4CC] mt-0.5 truncate">
            Classified as {slot} in dataset
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs text-[#A5B4CC]">
            <Calendar className="w-4 h-4 text-[#60A5FA]" />
            Historical Range
          </div>
          <p className="text-base font-bold text-[#F8FAFC] tabular-nums mt-2">
            {data?.date_min && data?.date_max ? `${data.date_min} → ${data.date_max}` : '—'}
          </p>
          <p className="text-[11px] text-[#A5B4CC] mt-0.5">
            {data ? `${data.businesses.length} hotels/hostels` : 'Loading...'}
          </p>
        </div>
      </div>

      {/* Actual Items Classified Under This Meal Type */}
      {data && data.unique_food_items.length > 0 && (
        <div className="glass-card p-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#A5B4CC] mr-1">
            {slot} items in dataset ({data.unique_food_items_count}):
          </span>
          {data.unique_food_items.map((item) => {
            const active = searchInput.trim().toLowerCase() === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                onClick={() => setSearchInput(active ? '' : item)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white border-blue-400'
                    : 'bg-blue-500/12 text-blue-200 border-blue-400/25 hover:bg-blue-500/20'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      )}

      {/* Search, Filter & Table Container */}
      <section className="glass-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-[#A5B4CC] mb-1">
              Search Food Item
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#A5B4CC] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={`Search ${slot.toLowerCase()} items...`}
                className="glass-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A5B4CC] mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="glass-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A5B4CC] mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="glass-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#A5B4CC] mb-1">
              Hotel / Hostel ID
            </label>
            <select
              value={businessId}
              onChange={(e) => {
                setBusinessId(e.target.value);
                setPage(1);
              }}
              className="glass-input w-full px-3 py-2 text-sm bg-slate-900"
            >
              <option value="">All ({data?.businesses.length ?? 10})</option>
              {(data?.businesses ?? []).map((bid) => (
                <option key={bid} value={bid}>
                  {bid}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="glass-input flex-1 px-2.5 py-2 text-sm bg-slate-900"
            >
              <option value={25}>25 / pg</option>
              <option value={50}>50 / pg</option>
              <option value={100}>100 / pg</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear filters"
                className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-[#A5B4CC] hover:text-white cursor-pointer"
              >
                <FilterX className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs min-w-[1080px]">
            <thead className="bg-black/30 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    className={`px-3 py-3 whitespace-nowrap ${col.align === 'right' ? 'text-right' : ''}`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-white cursor-pointer ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.label}</span>
                        {sortBy === col.key ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[#60A5FA]" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[#60A5FA]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-sm text-[#A5B4CC]">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#60A5FA]" />
                    Loading {slot} historical records...
                  </td>
                </tr>
              ) : !data || data.records.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-sm text-[#A5B4CC]">
                    No historical records available
                  </td>
                </tr>
              ) : (
                data.records.map((row, idx) => (
                  <tr
                    key={`${row.Business_ID}-${row.Date}-${row.Food_Item}-${idx}`}
                    className="hover:bg-white/5 transition"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-[#F8FAFC] tabular-nums">{row.Date}</div>
                      <div className="text-[10px] text-[#A5B4CC]">{row.Day}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[#A5B4CC] tabular-nums whitespace-nowrap">
                      {row.Business_ID}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#F8FAFC] whitespace-nowrap">
                      {row.Food_Item}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge label={row.Meal_Type} tone="sky" />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      <div className="text-[#F8FAFC]">
                        {row.Occupied_Rooms}/{row.Total_Rooms}
                      </div>
                      <div className="text-[10px] text-[#A5B4CC]">{row.Room_Occupancy_Rate}%</div>
                    </td>
                    <td
                      className="px-3 py-2.5 text-right tabular-nums text-[#A5B4CC]"
                      title={`Expected In-House: ${row.Expected_In_House_Guests}, External: ${row.Expected_External_Diners}`}
                    >
                      {row.Expected_Meal_Participants}
                    </td>
                    <td
                      className="px-3 py-2.5 text-right tabular-nums text-[#A5B4CC]"
                      title={`Actual In-House: ${row.In_House_Guests}, External: ${row.External_Diners}`}
                    >
                      {row.Actual_Meal_Participants}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-[#60A5FA]">
                      {row.Actual_Demand}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#F8FAFC]">
                      {row.Portions_Prepared}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-300">
                      {row.Portions_Served}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-amber-300">
                      {row.Leftover_Portions}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-300">
                      {row.Waste_Portions}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#A5B4CC]">
          <span className="tabular-nums">
            Showing <strong className="text-[#F8FAFC]">{startRow.toLocaleString()}</strong>–
            <strong className="text-[#F8FAFC]">{endRow.toLocaleString()}</strong> of{' '}
            <strong className="text-[#F8FAFC]">
              {(data?.filtered_records ?? 0).toLocaleString()}
            </strong>{' '}
            records
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!data || data.page <= 1 || loading}
              onClick={() => setPage(1)}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 disabled:opacity-40 cursor-pointer"
              aria-label="First page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!data || data.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 tabular-nums text-[#F8FAFC]">
              Page {data?.page ?? 1} of {Math.max(1, data?.total_pages ?? 1)}
            </span>
            <button
              type="button"
              disabled={!data || data.page >= data.total_pages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!data || data.page >= data.total_pages || loading}
              onClick={() => setPage(data?.total_pages ?? 1)}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 disabled:opacity-40 cursor-pointer"
              aria-label="Last page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
