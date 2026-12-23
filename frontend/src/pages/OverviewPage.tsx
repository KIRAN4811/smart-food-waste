import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  ChefHat,
  Database,
  Loader2,
  Percent,
  ShoppingBag,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { DailySalesChart } from '../charts/DailySalesChart';
import { FoodWasteComparisonChart } from '../charts/FoodWasteComparisonChart';
import { MonthlyWasteChart } from '../charts/MonthlyWasteChart';
import { WeeklyWasteChart } from '../charts/WeeklyWasteChart';
import { Badge, statusTone } from '../components/Badge';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { useAppData } from '../hooks/useAppData';
import { formatCurrency } from '../utils/format';

export function OverviewPage() {
  const { dashboard, loading } = useAppData();

  if (loading && !dashboard) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        <p className="text-sm font-medium">Loading live statistics from SQLite database...</p>
      </div>
    );
  }

  const d = dashboard ?? {
    total_food_prepared: 0,
    total_food_sold: 0,
    total_food_wasted: 0,
    total_leftover: 0,
    total_customers: 0,
    total_sales_amount: 0,
    food_waste_percentage: 0,
    total_inventory_items: 0,
    low_stock_count: 0,
    total_food_items: 0,
    historical_records_count: 0,
    data_source: 'empty' as const,
    daily_sales_chart: [],
    weekly_waste_chart: [],
    monthly_waste_analysis: [],
    food_waste_comparison: [],
    recent_activities: [],
    low_stock_alerts: [],
  };

  return (
    <div>
      <PageHeader
        title="Overview Dashboard"
        subtitle="Live statistics calculated dynamically from your SQLite database records."
        action={
          <Link
            to="../reports"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition shadow-xs"
          >
            View Reports
          </Link>
        }
      />

      {d.data_source === 'empty' && (
        <div className="mb-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Database connected ({d.total_food_items} menu items ready)
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Start by recording daily preparation, sales, or waste — or upload a CSV on Historical Data — and all KPIs and charts here will populate automatically.
              </p>
            </div>
          </div>
          <Link
            to="../preparation"
            className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shrink-0 text-center"
          >
            Record Preparation
          </Link>
        </div>
      )}

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Food Prepared"
          value={`${d.total_food_prepared.toLocaleString()} plates`}
          subtitle={`${d.total_food_items} menu items tracked`}
          icon={ChefHat}
          tone="navy"
        />
        <StatCard
          title="Total Food Sold"
          value={`${d.total_food_sold.toLocaleString()} plates`}
          subtitle={`Revenue: ${formatCurrency(d.total_sales_amount)}`}
          icon={ShoppingBag}
          tone="emerald"
        />
        <StatCard
          title="Total Food Wasted"
          value={`${d.total_food_wasted.toLocaleString()} plates`}
          subtitle={`${d.total_leftover.toLocaleString()} leftover recorded`}
          icon={Trash2}
          tone="rose"
        />
        <StatCard
          title="Total Customers"
          value={d.total_customers.toLocaleString()}
          subtitle={`Source: ${d.data_source}`}
          icon={Users}
          tone="sky"
        />
        <StatCard
          title="Food Waste Percentage"
          value={`${d.food_waste_percentage}%`}
          subtitle="Discarded ÷ Prepared"
          icon={Percent}
          tone="amber"
        />
        <StatCard
          title="Total Inventory"
          value={`${d.total_inventory_items} items`}
          subtitle={`${d.low_stock_count} need attention`}
          icon={Boxes}
          tone="emerald"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Daily Food Sales</h2>
            <p className="text-xs text-slate-500">Revenue collected per day (from database)</p>
          </div>
          <DailySalesChart data={d.daily_sales_chart} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Weekly Food Waste</h2>
            <p className="text-xs text-slate-500">Leftover vs. discarded quantities</p>
          </div>
          <WeeklyWasteChart data={d.weekly_waste_chart} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Monthly Waste Analysis</h2>
            <p className="text-xs text-slate-500">Prepared, sold, waste, and waste %</p>
          </div>
          <MonthlyWasteChart data={d.monthly_waste_analysis} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Food Item-Wise Waste</h2>
            <p className="text-xs text-slate-500">Highest discarded food items</p>
          </div>
          <FoodWasteComparisonChart data={d.food_waste_comparison} />
        </section>
      </div>

      {/* Bottom Row: Recent Activities + Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Activities</h2>
          {d.recent_activities.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No recent activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.recent_activities.map((activity) => (
                <li key={activity.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        activity.type === 'sales'
                          ? 'bg-emerald-50 text-emerald-600'
                          : activity.type === 'waste'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {activity.type === 'sales' ? (
                        <ShoppingBag className="w-4 h-4" />
                      ) : activity.type === 'waste' ? (
                        <Trash2 className="w-4 h-4" />
                      ) : (
                        <UtensilsCrossed className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{activity.title}</p>
                      <p className="text-xs text-slate-500 truncate">{activity.detail}</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums shrink-0">{activity.date}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Stock Alerts
            </h2>
            <Link to="../inventory" className="text-xs font-medium text-emerald-600 hover:text-emerald-700">
              Manage
            </Link>
          </div>
          {d.low_stock_alerts.length === 0 ? (
            <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
              {d.total_inventory_items === 0
                ? 'No inventory items added yet.'
                : 'All inventory items are well stocked.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {d.low_stock_alerts.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.item_name}</p>
                    <p className="text-xs text-slate-500">
                      {item.quantity} {item.unit} • Exp: {item.expiry_date}
                    </p>
                  </div>
                  <Badge label={item.stock_status} tone={statusTone(item.stock_status)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
