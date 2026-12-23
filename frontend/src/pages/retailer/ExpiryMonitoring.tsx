import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { DemoCrudModule } from '../../components/DemoCrudModule';
import { PageHeader } from '../../components/PageHeader';
import { RETAILER_DEMO } from '../../data/portalDemoData';
import { portalsApi } from '../../services/api';
import type { RetailerSummary } from '../../types';

export function ExpiryMonitoring({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const [summary, setSummary] = useState<RetailerSummary | null>(null);

  useEffect(() => {
    if (!isLiveWorkspace) return;
    portalsApi
      .retailerSummary()
      .then((res) => setSummary(res))
      .catch(() => setSummary(null));
  }, [isLiveWorkspace]);

  if (!isLiveWorkspace) {
    return (
      <DemoCrudModule
        title="Expiry Date Monitoring"
        subtitle="Track upcoming batch expiry dates and schedule markdowns or donations before spoilage."
        accentHex="#9333EA"
        columns={[
          { key: 'product', label: 'Product' },
          { key: 'batch', label: 'Batch' },
          { key: 'stock', label: 'Stock' },
          { key: 'expiryDate', label: 'Expiry Date' },
          { key: 'daysLeft', label: 'Days Left' },
          { key: 'supplier', label: 'Supplier' },
          { key: 'action', label: 'Suggested Action', isBadge: true },
        ]}
        initialRows={RETAILER_DEMO.expiryRows.map((r) => ({ ...r, id: String(r.id) }))}
        addFields={[
          { key: 'product', label: 'Product Name' },
          { key: 'batch', label: 'Batch Code' },
          { key: 'stock', label: 'Stock Quantity', type: 'number' },
          { key: 'expiryDate', label: 'Expiry Date', type: 'date' },
          { key: 'supplier', label: 'Supplier' },
          { key: 'action', label: 'Action', placeholder: 'Monitor / Markdown' },
        ]}
      />
    );
  }

  const alerts = summary?.expiry_alerts ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expiry Date Monitoring"
        subtitle="Live expiry tracker computed from your SQLite retailer stock items."
      />
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#9333EA]" />
          <h2 className="text-sm font-bold text-[#1E293B]">Upcoming &amp; Expired Stock</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Days Left</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                    No items near expiry right now.
                  </td>
                </tr>
              ) : (
                alerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#1E293B]">{a.item_name}</td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {a.quantity} {a.unit}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{a.supplier_name || '—'}</td>
                    <td className="px-4 py-3 tabular-nums text-[#64748B]">{a.expiry_date}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold text-[#1E293B]">{a.days_left}</td>
                    <td className="px-4 py-3">
                      <Badge
                        label={a.stock_status}
                        tone={a.days_left <= 0 ? 'rose' : a.days_left <= 3 ? 'amber' : 'emerald'}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
