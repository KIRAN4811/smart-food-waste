import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  ChefHat,
  Database,
  IndianRupee,
  Loader2,
  ReceiptText,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, restaurantApi, type RestaurantDashboardData } from '../../services/api';
import { formatCurrency } from '../../utils/format';

interface RestaurantDashboardProps {
  isLiveWorkspace: boolean;
}

const ESTIMATED_KPIS = {
  totalOrdersToday: 148,
  todaysRevenue: 28450,
  estimatedCustomers: 165,
  totalMenuItems: 24,
  predictedFoodDemand: 185,
  foodWasteTodayKg: 8.5,
  wasteReductionPct: 18,
  lowStockIngredients: 5,
};

const ESTIMATED_SALES_7_DAYS = [
  { day: 'Monday', revenue: 18500 },
  { day: 'Tuesday', revenue: 21200 },
  { day: 'Wednesday', revenue: 19800 },
  { day: 'Thursday', revenue: 24600 },
  { day: 'Friday', revenue: 27300 },
  { day: 'Saturday', revenue: 32500 },
  { day: 'Sunday', revenue: 28450 },
];

const ESTIMATED_BEST_SELLERS = [
  { dish: 'Chicken Biryani', qty: 52 },
  { dish: 'Veg Biryani', qty: 38 },
  { dish: 'Fried Rice', qty: 31 },
  { dish: 'Dosa', qty: 28 },
  { dish: 'Burger', qty: 24 },
];

const ESTIMATED_DEMAND_OVERVIEW = [
  { dish: 'Chicken Biryani', predicted: 55 },
  { dish: 'Veg Biryani', predicted: 40 },
  { dish: 'Fried Rice', predicted: 35 },
  { dish: 'Dosa', predicted: 30 },
  { dish: 'Burger', predicted: 25 },
];

const ESTIMATED_WASTE_OVERVIEW = [
  { item: 'Fried Rice', wasteKg: 2.1 },
  { item: 'Veg Biryani', wasteKg: 1.8 },
  { item: 'Chicken Biryani', wasteKg: 1.5 },
  { item: 'Dosa', wasteKg: 1.2 },
  { item: 'Other Items', wasteKg: 1.9 },
];

const ESTIMATED_LOW_STOCK = [
  { name: 'Rice', status: 'Low Stock' },
  { name: 'Cooking Oil', status: 'Low Stock' },
  { name: 'Onions', status: 'Low Stock' },
  { name: 'Tomatoes', status: 'Low Stock' },
  { name: 'Paneer', status: 'Low Stock' },
];

export function RestaurantDashboard({ isLiveWorkspace }: RestaurantDashboardProps) {
  const { showToast } = useToast();
  const { refreshAll } = useAppData();
  const [data, setData] = useState<RestaurantDashboardData | null>(null);
  const [loading, setLoading] = useState(isLiveWorkspace);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!isLiveWorkspace) return;
    setLoading(true);
    try {
      const res = await restaurantApi.dashboard();
      setData(res);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Unable to load restaurant dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, [isLiveWorkspace, showToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleSeedMenu = async () => {
    setSeeding(true);
    try {
      const res = await restaurantApi.seedMenu();
      showToast(
        'success',
        res.added_count > 0
          ? `Added ${res.added_count} restaurant menu items (${res.total_menu_items} total).`
          : `All 24 verified restaurant menu items are already present (${res.total_menu_items} total).`
      );
      await Promise.all([loadDashboard(), refreshAll()]);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  // Switch automatically to real DB records as soon as live operational transactions exist
  const hasLiveOperationalData = Boolean(
    isLiveWorkspace &&
      data &&
      (data.total_orders > 0 ||
        data.total_revenue > 0 ||
        data.actual_food_waste > 0 ||
        data.low_stock_alerts_count > 0)
  );
  const usingEstimated = !hasLiveOperationalData;

  const totalOrders = usingEstimated ? ESTIMATED_KPIS.totalOrdersToday : data!.total_orders;
  const revenue = usingEstimated ? ESTIMATED_KPIS.todaysRevenue : data!.total_revenue;
  const estCustomers = usingEstimated
    ? ESTIMATED_KPIS.estimatedCustomers
    : data!.estimated_customers;
  const totalMenuItems =
    isLiveWorkspace && data && data.total_menu_items > 0
      ? data.total_menu_items
      : ESTIMATED_KPIS.totalMenuItems;
  const predictedDemand =
    isLiveWorkspace && data && data.predicted_demand > 0
      ? data.predicted_demand
      : ESTIMATED_KPIS.predictedFoodDemand;
  const foodWaste = usingEstimated ? ESTIMATED_KPIS.foodWasteTodayKg : data!.actual_food_waste;
  const wasteReduction = usingEstimated
    ? `${ESTIMATED_KPIS.wasteReductionPct}%`
    : `${Math.max(0, 100 - Math.round(data!.food_waste_percentage))}%`;
  const lowStockCount = usingEstimated
    ? ESTIMATED_KPIS.lowStockIngredients
    : data!.low_stock_alerts_count;

  const salesChartData =
    !usingEstimated && data && data.daily_sales_chart.length > 0
      ? data.daily_sales_chart.map((p) => ({ day: p.date.slice(5), revenue: p.total_amount }))
      : ESTIMATED_SALES_7_DAYS;

  const wasteByItemData =
    !usingEstimated && data && data.waste_analysis.length > 0
      ? data.waste_analysis.map((w) => ({ item: w.food_name, wasteKg: w.waste_quantity }))
      : ESTIMATED_WASTE_OVERVIEW;

  const bestSellers =
    !usingEstimated && data && data.best_selling_dishes.length > 0
      ? data.best_selling_dishes.map((d) => ({ dish: d.dish_name, qty: d.quantity_sold }))
      : ESTIMATED_BEST_SELLERS;

  const ingredientAlerts =
    !usingEstimated && data && data.ingredient_stock_alerts.length > 0
      ? data.ingredient_stock_alerts.map((i) => ({
          name: `${i.name} (${i.available_quantity} ${i.unit})`,
          status: i.stock_status,
        }))
      : ESTIMATED_LOW_STOCK;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurant Management Dashboard"
        subtitle={
          usingEstimated
            ? 'Showing realistic estimated values until live restaurant orders, sales, and waste records are added.'
            : 'Live restaurant orders, revenue, ingredients, waste, and AI demand metrics from database.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isLiveWorkspace && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedMenu()}
                className="glass-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {seeding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-[#FB923C]" />
                )}
                Sync 24 Dataset Menu Items
              </button>
            )}
            <Link
              to="../orders"
              className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition"
            >
              <ReceiptText className="w-4 h-4" />
              Manage Orders
            </Link>
          </div>
        }
      />

      {loading && !data ? (
        <div className="glass-surface p-10 text-center text-sm text-[#A5B4CC]">
          <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-[#F97316]" />
          Loading restaurant dashboard...
        </div>
      ) : (
        <>
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Total Orders Today"
              value={totalOrders.toLocaleString()}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Live DB orders'}
              icon={ReceiptText}
              tone="orange"
            />
            <StatCard
              title="Today's Revenue"
              value={formatCurrency(revenue)}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Live DB revenue'}
              icon={IndianRupee}
              tone="navy"
            />
            <StatCard
              title="Estimated Customers"
              value={estCustomers.toLocaleString()}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'From AI kitchen plan'}
              icon={Users}
              tone="orange"
            />
            <StatCard
              title="Total Menu Items"
              value={totalMenuItems.toLocaleString()}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Restaurant DB menu'}
              icon={Utensils}
              tone="navy"
            />
            <StatCard
              title="Predicted Food Demand"
              value={`${predictedDemand.toLocaleString()} portions`}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Restaurant ML forecast'}
              icon={TrendingUp}
              tone="orange"
            />
            <StatCard
              title="Food Waste Today"
              value={`${foodWaste} kg`}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Measured waste'}
              icon={Trash2}
              tone="rose"
            />
            <StatCard
              title="Waste Reduction"
              value={wasteReduction}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Efficiency score'}
              icon={Sparkles}
              tone="emerald"
            />
            <StatCard
              title="Low-Stock Ingredients"
              value={lowStockCount}
              subtitle={usingEstimated ? 'Estimated / Demo Data' : 'Items below min stock'}
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          {/* Charts: 7-Day Sales Overview + Food Waste Overview */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="glass-surface p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">Sales Overview (Last 7 Days)</h2>
                  <p className="text-xs text-[#A5B4CC]">
                    {usingEstimated ? 'Estimated / Demo Data' : 'Live daily revenue'}
                  </p>
                </div>
                {usingEstimated && <Badge label="Estimated" tone="amber" />}
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                    <Tooltip />
                    <Bar dataKey="revenue" name="Revenue (₹)" fill="#F97316" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="glass-surface p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">Food Waste Overview</h2>
                  <p className="text-xs text-[#A5B4CC]">
                    {usingEstimated ? 'Estimated waste by food item (kg)' : 'Actual discarded food by item'}
                  </p>
                </div>
                {usingEstimated && <Badge label="Estimated" tone="amber" />}
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wasteByItemData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="item" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                    <Tooltip />
                    <Bar dataKey="wasteKg" name="Waste (kg)" fill="#FB7185" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Best Sellers + Demand Prediction Overview + Low-Stock Ingredients */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="glass-surface p-5">
              <h2 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2 mb-4">
                <Award className="w-4 h-4 text-[#FB923C]" />
                Best-Selling Food Items
              </h2>
              <ul className="space-y-2.5">
                {bestSellers.map((d) => (
                  <li
                    key={d.dish}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 text-sm"
                  >
                    <span className="font-semibold text-[#F8FAFC]">{d.dish}</span>
                    <span className="font-bold text-[#FB923C] tabular-nums">{d.qty} sold</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface p-5">
              <h2 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-[#FB923C]" />
                Demand Prediction Overview
              </h2>
              <ul className="space-y-2.5">
                {ESTIMATED_DEMAND_OVERVIEW.map((d) => (
                  <li
                    key={d.dish}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 text-sm"
                  >
                    <span className="font-semibold text-[#F8FAFC]">{d.dish}</span>
                    <span className="font-bold text-[#F8FAFC] tabular-nums">{d.predicted} portions</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2">
                  <ChefHat className="w-4 h-4 text-[#FB923C]" />
                  Ingredient Stock Alerts
                </h2>
                <Link to="../inventory" className="text-xs font-semibold text-[#FB923C] hover:underline">
                  Manage →
                </Link>
              </div>
              <ul className="space-y-2.5">
                {ingredientAlerts.map((ing) => (
                  <li
                    key={ing.name}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 text-sm"
                  >
                    <span className="font-semibold text-[#F8FAFC]">{ing.name}</span>
                    <Badge label={ing.status} tone="amber" />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
