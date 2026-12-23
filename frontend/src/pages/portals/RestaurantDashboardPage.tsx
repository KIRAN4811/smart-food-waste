import { useCallback, useEffect, useState } from 'react';
import {
  ChefHat,
  IndianRupee,
  Loader2,
  ReceiptText,
  ShoppingBag,
  Trash2,
  Users,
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
import { DailySalesChart } from '../../charts/DailySalesChart';
import { FoodWasteComparisonChart } from '../../charts/FoodWasteComparisonChart';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, portalsApi } from '../../services/api';
import type { RestaurantSummary } from '../../types';
import { formatCurrency } from '../../utils/format';

export function RestaurantDashboardPage() {
  const { preparations, sales, wasteRecords } = useAppData();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<RestaurantSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const data = await portalsApi.restaurantSummary();
      setSummary(data);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, preparations.length, sales.length, wasteRecords.length]);

  if (loading && !summary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Loading Restaurant Portal dashboard...</p>
      </div>
    );
  }

  const d = summary ?? {
    portal: 'restaurant' as const,
    organization_name: '',
    total_orders: 0,
    total_customers: 0,
    total_revenue: 0,
    food_prepared: 0,
    food_sold: 0,
    food_wasted: 0,
    food_waste_percentage: 0,
    best_selling_dishes: [],
    waste_analysis: [],
    daily_sales_chart: [],
  };

  return (
    <div>
      <PageHeader
        title="Restaurant Dashboard"
        subtitle={`Orders, revenue, best-selling dishes, and kitchen waste analysis for ${d.organization_name}.`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard title="Total Orders" value={d.total_orders.toLocaleString()} icon={ReceiptText} tone="sky" />
        <StatCard title="Total Customers" value={d.total_customers.toLocaleString()} icon={Users} tone="navy" />
        <StatCard title="Total Revenue" value={formatCurrency(d.total_revenue)} icon={IndianRupee} tone="emerald" />
        <StatCard title="Food Prepared" value={`${d.food_prepared.toLocaleString()} plates`} icon={ChefHat} tone="navy" />
        <StatCard title="Food Sold" value={`${d.food_sold.toLocaleString()} plates`} icon={ShoppingBag} tone="emerald" />
        <StatCard
          title="Food Wasted"
          value={`${d.food_wasted.toLocaleString()} plates`}
          subtitle={`Waste rate: ${d.food_waste_percentage}%`}
          icon={Trash2}
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Best-Selling Dishes</h2>
          <p className="text-xs text-slate-500 mb-4">Top dishes ranked by quantity sold</p>
          {d.best_selling_dishes.length === 0 ? (
            <p className="h-64 flex items-center justify-center text-sm text-slate-400">
              No sales recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.best_selling_dishes} layout="vertical" margin={{ top: 4, right: 20, left: 12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="dish_name" width={100} tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="quantity_sold" name="Dishes Sold" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Kitchen Waste Analysis</h2>
          <p className="text-xs text-slate-500 mb-4">Waste quantity by menu dish</p>
          <FoodWasteComparisonChart data={d.waste_analysis} />
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-1">Daily Revenue Trend</h2>
        <p className="text-xs text-slate-500 mb-4">Sales revenue over time from SQLite</p>
        <DailySalesChart data={d.daily_sales_chart} />
      </section>
    </div>
  );
}
