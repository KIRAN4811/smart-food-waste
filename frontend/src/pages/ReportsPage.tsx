import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Badge, statusTone } from '../components/Badge';
import { PageHeader } from '../components/PageHeader';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage, reportsApi } from '../services/api';
import type { ReportOut } from '../types';
import { downloadCsvFile, formatCurrency } from '../utils/format';

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'sales' | 'waste' | 'inventory';

const TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'daily', label: 'Daily Report' },
  { id: 'weekly', label: 'Weekly Report' },
  { id: 'monthly', label: 'Monthly Report' },
  { id: 'sales', label: 'Sales Report' },
  { id: 'waste', label: 'Waste Report' },
  { id: 'inventory', label: 'Inventory Report' },
];

export function ReportsPage() {
  const { sales, wasteRecords, inventory } = useAppData();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ReportTab>('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [periodReport, setPeriodReport] = useState<ReportOut | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const isPeriodTab = activeTab === 'daily' || activeTab === 'weekly' || activeTab === 'monthly';

  useEffect(() => {
    if (!isPeriodTab) return;
    let cancelled = false;
    const load = async () => {
      setReportLoading(true);
      try {
        const data = await reportsApi.getPeriod(activeTab, {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        });
        if (!cancelled) setPeriodReport(data);
      } catch (err) {
        if (!cancelled) showToast('error', getApiErrorMessage(err));
      } finally {
        if (!cancelled) setReportLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeTab, isPeriodTab, startDate, endDate, sales, wasteRecords, showToast]);

  const inRange = (dateStr: string) => {
    if (startDate && dateStr < startDate) return false;
    if (endDate && dateStr > endDate) return false;
    return true;
  };

  const filteredSales = useMemo(() => sales.filter((s) => inRange(s.date)), [sales, startDate, endDate]);
  const filteredWaste = useMemo(() => wasteRecords.filter((w) => inRange(w.date)), [wasteRecords, startDate, endDate]);

  const handleDownloadCsv = async () => {
    try {
      if (isPeriodTab) {
        await reportsApi.downloadPeriodCsv(activeTab, {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        });
      } else if (activeTab === 'inventory') {
        await reportsApi.downloadInventoryCsv();
      } else if (activeTab === 'sales') {
        downloadCsvFile(
          'sales_report.csv',
          ['date', 'food_name', 'quantity_sold', 'customer_count', 'total_amount'],
          filteredSales.map((s) => ({
            date: s.date,
            food_name: s.food_name ?? `Food #${s.food_id}`,
            quantity_sold: s.quantity_sold,
            customer_count: s.customer_count,
            total_amount: s.total_amount,
          }))
        );
      } else {
        downloadCsvFile(
          'waste_report.csv',
          ['date', 'food_name', 'leftover_quantity', 'waste_quantity', 'waste_reason'],
          filteredWaste.map((w) => ({
            date: w.date,
            food_name: w.food_name ?? `Food #${w.food_id}`,
            leftover_quantity: w.leftover_quantity,
            waste_quantity: w.waste_quantity,
            waste_reason: w.waste_reason,
          }))
        );
      }
      showToast('success', `Downloaded ${activeTab}_report.csv`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const periodRows = periodReport?.rows ?? [];

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Generate daily, weekly, monthly, sales, waste, and inventory reports directly from SQLite."
        action={
          <button
            type="button"
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
        }
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer border ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab !== 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 flex flex-wrap items-center gap-3 shadow-xs">
          <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Date Range:
          </div>
          <input
            type="date"
            aria-label="Report start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-xl border border-slate-300"
          />
          <span className="text-slate-400 text-sm">to</span>
          <input
            type="date"
            aria-label="Report end date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-xl border border-slate-300"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Reset Dates
            </button>
          )}
        </div>
      )}

      {isPeriodTab && (
        <TableCard label={`${activeTab} summary report`}>
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Period</th>
                <th className="px-5 py-3.5">Prepared</th>
                <th className="px-5 py-3.5">Sold</th>
                <th className="px-5 py-3.5">Customers</th>
                <th className="px-5 py-3.5">Sales Revenue</th>
                <th className="px-5 py-3.5">Leftover</th>
                <th className="px-5 py-3.5">Waste</th>
                <th className="px-5 py-3.5">Waste %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {reportLoading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                    Generating {activeTab} report...
                  </td>
                </tr>
              ) : periodRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    No database records found in the selected date range.
                  </td>
                </tr>
              ) : (
                periodRows.map((row) => (
                  <tr key={row.period} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">{row.period}</td>
                    <td className="px-5 py-3.5 tabular-nums">{row.quantity_prepared}</td>
                    <td className="px-5 py-3.5 tabular-nums text-emerald-700 font-medium">{row.quantity_sold}</td>
                    <td className="px-5 py-3.5 tabular-nums">{row.total_customers}</td>
                    <td className="px-5 py-3.5 tabular-nums font-medium">{formatCurrency(row.total_sales_amount)}</td>
                    <td className="px-5 py-3.5 tabular-nums text-amber-700">{row.leftover_quantity}</td>
                    <td className="px-5 py-3.5 tabular-nums text-rose-700 font-semibold">{row.waste_quantity}</td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <Badge
                        label={`${row.waste_percentage}%`}
                        tone={row.waste_percentage > 10 ? 'rose' : row.waste_percentage > 5 ? 'amber' : 'emerald'}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableCard>
      )}

      {activeTab === 'sales' && (
        <TableCard label="Food sales report">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Food Item</th>
                <th className="px-5 py-3.5">Qty Sold</th>
                <th className="px-5 py-3.5">Customers</th>
                <th className="px-5 py-3.5">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    No sales records in range.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 text-slate-600 tabular-nums">{s.date}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {s.food_name ?? `Food #${s.food_id}`}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">{s.quantity_sold}</td>
                    <td className="px-5 py-3.5 tabular-nums">{s.customer_count}</td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-700 tabular-nums">
                      {formatCurrency(s.total_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableCard>
      )}

      {activeTab === 'waste' && (
        <TableCard label="Food waste report">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Food Item</th>
                <th className="px-5 py-3.5">Leftover</th>
                <th className="px-5 py-3.5">Discarded Waste</th>
                <th className="px-5 py-3.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredWaste.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    No waste records in range.
                  </td>
                </tr>
              ) : (
                filteredWaste.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 text-slate-600 tabular-nums">{w.date}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {w.food_name ?? `Food #${w.food_id}`}
                    </td>
                    <td className="px-5 py-3.5 text-amber-700 tabular-nums">{w.leftover_quantity}</td>
                    <td className="px-5 py-3.5 font-semibold text-rose-700 tabular-nums">{w.waste_quantity}</td>
                    <td className="px-5 py-3.5 text-slate-600">{w.waste_reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableCard>
      )}

      {activeTab === 'inventory' && (
        <TableCard label="Inventory stock report">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Item Name</th>
                <th className="px-5 py-3.5">Quantity</th>
                <th className="px-5 py-3.5">Purchase Date</th>
                <th className="px-5 py-3.5">Expiry Date</th>
                <th className="px-5 py-3.5">Stock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    No inventory items recorded.
                  </td>
                </tr>
              ) : (
                inventory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{item.item_name}</td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 tabular-nums">{item.purchase_date}</td>
                    <td className="px-5 py-3.5 text-slate-600 tabular-nums">{item.expiry_date}</td>
                    <td className="px-5 py-3.5">
                      <Badge label={item.stock_status} tone={statusTone(item.stock_status)} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableCard>
      )}
    </div>
  );
}
