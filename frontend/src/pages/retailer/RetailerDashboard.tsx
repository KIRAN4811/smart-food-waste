import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Boxes, Clock, IndianRupee, Package, TrendingUp } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { RETAILER_DEMO } from '../../data/portalDemoData';
import { portalsApi } from '../../services/api';
import type { RetailerSummary } from '../../types';
import { formatCurrency } from '../../utils/format';

interface RetailerDashboardProps {
  isLiveWorkspace: boolean;
}

export function RetailerDashboard({ isLiveWorkspace }: RetailerDashboardProps) {
  const [summary, setSummary] = useState<RetailerSummary | null>(null);

  useEffect(() => {
    if (!isLiveWorkspace) return;
    portalsApi
      .retailerSummary()
      .then((res) => setSummary(res))
      .catch(() => setSummary(null));
  }, [isLiveWorkspace]);

  const totalProducts = isLiveWorkspace ? summary?.total_products ?? 0 : RETAILER_DEMO.kpis.totalProducts;
  const stockAvailable = isLiveWorkspace
    ? summary?.total_stock_available ?? 0
    : RETAILER_DEMO.kpis.stockAvailable;
  const dailySales = isLiveWorkspace ? summary?.total_sales ?? 0 : RETAILER_DEMO.kpis.dailySales;
  const nearExpiry = isLiveWorkspace ? summary?.expiring_products ?? 0 : RETAILER_DEMO.kpis.nearExpiry;
  const lowStock = isLiveWorkspace ? summary?.low_stock_products ?? 0 : RETAILER_DEMO.kpis.lowStockAlerts;
  const predictedDemand = isLiveWorkspace
    ? Math.max(0, summary?.products_sold ?? 0)
    : RETAILER_DEMO.kpis.predictedDemand;

  const salesChartData = isLiveWorkspace
    ? (summary?.product_waste_analysis ?? []).map((p) => ({
        product: p.product_name,
        sold: Math.max(0, Math.round((summary?.products_sold ?? 0) / Math.max(1, summary?.product_waste_analysis.length ?? 1))),
        stock: p.waste_quantity,
      }))
    : RETAILER_DEMO.productSales;

  const expiryRows = isLiveWorkspace
    ? (summary?.expiry_alerts ?? []).map((a) => ({
        id: a.id,
        product: a.item_name,
        stock: a.quantity,
        unit: a.unit,
        expiryDate: a.expiry_date,
        daysLeft: a.days_left,
        supplier: a.supplier_name || '—',
        action: a.days_left <= 0 ? 'Remove / Expired' : a.days_left <= 3 ? 'Discount now' : 'Monitor',
      }))
    : RETAILER_DEMO.expiryRows;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retailer Management Dashboard"
        subtitle={
          isLiveWorkspace
            ? 'Live grocery catalog, stock quantities, expiry alerts, and retail sales from SQLite.'
            : 'Previewing Retailer workspace with clearly labelled demonstration records.'
        }
        action={
          <Link
            to="../expiry"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] text-white text-sm font-semibold transition"
          >
            <Clock className="w-4 h-4" />
            Expiry Monitoring
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Products"
          value={totalProducts.toLocaleString()}
          subtitle={isLiveWorkspace ? `${summary?.catalog_products ?? 0} catalog SKUs` : 'Demo SKUs tracked'}
          icon={Package}
          tone="purple"
        />
        <StatCard
          title="Total Stock Available"
          value={stockAvailable.toLocaleString()}
          subtitle="Units currently on shelves"
          icon={Boxes}
          tone="navy"
        />
        <StatCard
          title="Daily Sales"
          value={formatCurrency(dailySales)}
          subtitle={isLiveWorkspace ? `${summary?.products_sold ?? 0} units sold` : 'Demo daily revenue'}
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          title="Products Near Expiry"
          value={nearExpiry}
          subtitle={isLiveWorkspace ? `${summary?.expired_products ?? 0} already expired` : 'Expiring within 4 days'}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Predicted Product Demand"
          value={`${predictedDemand} units`}
          subtitle="Based on recorded sales"
          icon={TrendingUp}
          tone="purple"
        />
        <StatCard
          title="Low Stock Alerts"
          value={lowStock}
          subtitle="Items needing reorder"
          icon={AlertTriangle}
          tone="rose"
        />
      </div>

      {/* Product Sales Chart + Expiry Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B]">
            {isLiveWorkspace ? 'Product Waste & Sales Snapshot' : 'Product-wise Sales Chart'}
          </h2>
          <p className="text-xs text-[#64748B] mb-4">Fast-moving vs remaining shelf stock</p>
          <div className="h-64">
            {salesChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                No product records available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="product" tick={{ fontSize: 11, fill: '#A5B4CC' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="sold" name="Units Sold" fill="#A855F7" radius={[8, 8, 0, 0]} />
                  <Bar
                    dataKey="stock"
                    name={isLiveWorkspace ? 'Waste Qty' : 'Stock Left'}
                    fill="#C084FC"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Expiry Monitoring Table</h2>
              <p className="text-xs text-[#64748B]">Prioritize markdowns before expiry dates</p>
            </div>
            <Link to="../expiry" className="text-xs font-semibold text-[#9333EA] hover:underline">
              Full List
            </Link>
          </div>
          {expiryRows.length === 0 ? (
            <p className="text-sm text-[#64748B] py-10 text-center">No expiring items detected.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Stock</th>
                    <th className="px-3 py-2.5">Expiry</th>
                    <th className="px-3 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiryRows.slice(0, 5).map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-[#1E293B]">{row.product}</td>
                      <td className="px-3 py-2.5 text-[#64748B]">
                        {row.stock} {row.unit}
                      </td>
                      <td className="px-3 py-2.5 text-[#64748B] tabular-nums">{row.expiryDate}</td>
                      <td className="px-3 py-2.5">
                        <Badge
                          label={row.action}
                          tone={row.daysLeft <= 0 ? 'rose' : row.daysLeft <= 2 ? 'amber' : 'slate'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
