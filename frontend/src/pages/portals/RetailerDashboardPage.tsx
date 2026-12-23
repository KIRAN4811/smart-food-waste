import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Clock,
  IndianRupee,
  Loader2,
  Package,
  PackageX,
  ShoppingBag,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, statusTone } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, portalsApi } from '../../services/api';
import type { RetailerSummary } from '../../types';
import { formatCurrency } from '../../utils/format';

export function RetailerDashboardPage() {
  const { foods, inventory, sales, wasteRecords } = useAppData();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<RetailerSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const data = await portalsApi.retailerSummary();
      setSummary(data);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, foods.length, inventory.length, sales.length, wasteRecords.length]);

  if (loading && !summary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
        <p className="text-sm font-medium">Loading Retailer Portal dashboard...</p>
      </div>
    );
  }

  const d = summary ?? {
    portal: 'retailer' as const,
    organization_name: '',
    total_products: 0,
    catalog_products: 0,
    stock_items: 0,
    total_stock_available: 0,
    products_sold: 0,
    low_stock_products: 0,
    expiring_products: 0,
    expired_products: 0,
    damaged_units: 0,
    total_sales: 0,
    product_waste_analysis: [],
    expiry_alerts: [],
  };

  return (
    <div>
      <PageHeader
        title="Retailer & Store Dashboard"
        subtitle={`Stock health, expiry tracking, sales revenue, and product waste for ${d.organization_name}.`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Products" value={d.total_products.toLocaleString()} subtitle={`${d.catalog_products} catalog • ${d.stock_items} stock SKUs`} icon={Package} tone="navy" />
        <StatCard title="Stock Available" value={d.total_stock_available.toLocaleString()} subtitle="Non-expired units" icon={Boxes} tone="emerald" />
        <StatCard title="Products Sold" value={d.products_sold.toLocaleString()} icon={ShoppingBag} tone="sky" />
        <StatCard title="Total Sales" value={formatCurrency(d.total_sales)} icon={IndianRupee} tone="emerald" />
        <StatCard title="Low-Stock Products" value={d.low_stock_products.toLocaleString()} icon={AlertTriangle} tone="amber" />
        <StatCard title="Expiring (≤7 days)" value={d.expiring_products.toLocaleString()} icon={Clock} tone="amber" />
        <StatCard title="Expired Products" value={d.expired_products.toLocaleString()} icon={PackageX} tone="rose" />
        <StatCard title="Damaged Units" value={d.damaged_units.toLocaleString()} icon={PackageX} tone="rose" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Product Waste Analysis</h2>
          <p className="text-xs text-slate-500 mb-4">Damaged &amp; discarded quantity by product</p>
          {d.product_waste_analysis.length === 0 ? (
            <p className="h-64 flex items-center justify-center text-sm text-slate-400">
              No product waste recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.product_waste_analysis.slice(0, 8)} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="product_name" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="waste_quantity" name="Wasted Qty" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Expiry &amp; Low-Stock Alerts</h2>
          <p className="text-xs text-slate-500 mb-4">Items expiring within 7 days or needing restock</p>
          {d.expiry_alerts.length === 0 ? (
            <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
              No expiring or low-stock products right now.
            </p>
          ) : (
            <ul className="space-y-2.5 max-h-64 overflow-y-auto">
              {d.expiry_alerts.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.item_name}</p>
                    <p className="text-xs text-slate-500">
                      {item.quantity} {item.unit} • Exp: {item.expiry_date}
                      {item.supplier_name ? ` • ${item.supplier_name}` : ''}
                    </p>
                  </div>
                  <Badge
                    label={item.days_left < 0 ? 'Expired' : item.days_left <= 7 ? `${item.days_left}d left` : item.stock_status}
                    tone={item.days_left < 0 ? 'rose' : statusTone(item.stock_status)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
