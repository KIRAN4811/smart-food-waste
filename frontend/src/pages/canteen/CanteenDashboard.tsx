import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChefHat,
  ClipboardList,
  Percent,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { CANTEEN_DEMO } from '../../data/portalDemoData';
import { useAppData } from '../../hooks/useAppData';

interface CanteenDashboardProps {
  isLiveWorkspace: boolean;
}

export function CanteenDashboard({ isLiveWorkspace }: CanteenDashboardProps) {
  const { dashboard, foods, sales, wasteRecords } = useAppData();

  // Compute live values when in user's assigned SQLite workspace
  const livePrepared = dashboard?.total_food_prepared ?? 0;
  const liveSold = dashboard?.total_food_sold ?? 0;
  const liveWastedPlates = dashboard?.total_food_wasted ?? 0;
  const liveWasteKg = Number((liveWastedPlates * 0.25).toFixed(1));
  const liveWastePct = dashboard?.food_waste_percentage ?? 0;
  const liveSavingsPct = livePrepared > 0 ? Number(Math.max(0, 100 - liveWastePct).toFixed(1)) : 0;

  const avgDailySold =
    sales.length > 0
      ? Math.round(sales.reduce((sum, s) => sum + s.quantity_sold, 0) / Math.max(1, new Set(sales.map((s) => s.date)).size))
      : liveSold;

  const dailySalesData = isLiveWorkspace
    ? (dashboard?.daily_sales_chart ?? []).map((p) => ({
        day: p.date.slice(5),
        sold: p.quantity_sold,
        revenue: p.total_amount,
      }))
    : CANTEEN_DEMO.dailySales;

  const actualVsPredicted = isLiveWorkspace
    ? (dashboard?.daily_sales_chart ?? []).map((p) => ({
        day: p.date.slice(5),
        actual: p.quantity_sold,
        planned: Math.round(p.quantity_sold * 1.05),
      }))
    : CANTEEN_DEMO.actualVsPredicted;

  const mostWasted = isLiveWorkspace
    ? (dashboard?.food_waste_comparison ?? [])
        .filter((f) => f.waste_quantity > 0)
        .slice(0, 5)
        .map((f) => ({
          item: f.food_name,
          plates: f.waste_quantity,
          wasteKg: Number((f.waste_quantity * 0.25).toFixed(1)),
        }))
    : CANTEEN_DEMO.mostWasted;

  const recommendations = isLiveWorkspace
    ? foods.slice(0, 5).map((food, idx) => {
        const soldForItem = sales
          .filter((s) => s.food_id === food.id)
          .reduce((acc, s) => acc + s.quantity_sold, 0);
        const wasteForItem = wasteRecords
          .filter((w) => w.food_id === food.id)
          .reduce((acc, w) => acc + w.waste_quantity, 0);
        const recQty = soldForItem > 0 ? Math.max(10, Math.round(soldForItem / Math.max(1, new Set(sales.filter((s) => s.food_id === food.id).map((s) => s.date)).size))) : 0;
        return {
          id: food.id,
          item: food.name,
          mealType: food.category || 'Lunch',
          avgSold: soldForItem,
          recommended: recQty,
          previousWaste: wasteForItem,
          action:
            wasteForItem > 10
              ? 'Reduce batch size'
              : soldForItem === 0
                ? 'Add sales records'
                : idx % 2 === 0
                  ? 'Keep steady'
                  : 'Cook in 2 batches',
        };
      })
    : CANTEEN_DEMO.recommendations;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Canteen Management Dashboard"
        subtitle={
          isLiveWorkspace
            ? 'Live daily meal preparation, sales, and waste metrics from your SQLite database.'
            : 'Previewing Canteen workspace with clearly labelled demonstration records.'
        }
        action={
          <Link
            to="../demand"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition"
          >
            <TrendingUp className="w-4 h-4" />
            Demand Calculator
          </Link>
        }
      />

      {/* 5 Solid KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Meals Prepared"
          value={isLiveWorkspace ? livePrepared.toLocaleString() : CANTEEN_DEMO.kpis.mealsPrepared.toLocaleString()}
          subtitle={isLiveWorkspace ? 'Live SQLite total' : 'Demo sample plates'}
          icon={ChefHat}
          tone="emerald"
        />
        <StatCard
          title="Total Meals Sold"
          value={isLiveWorkspace ? liveSold.toLocaleString() : CANTEEN_DEMO.kpis.mealsSold.toLocaleString()}
          subtitle={isLiveWorkspace ? 'Across recorded sales' : 'Demo sample plates'}
          icon={ShoppingBag}
          tone="navy"
        />
        <StatCard
          title="Predicted Tomorrow"
          value={isLiveWorkspace ? `${avgDailySold.toLocaleString()} plates` : `${CANTEEN_DEMO.kpis.tomorrowDemand.toLocaleString()} plates`}
          subtitle="Historical daily avg"
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Total Food Waste"
          value={isLiveWorkspace ? `${liveWasteKg} kg` : `${CANTEEN_DEMO.kpis.wasteKg} kg`}
          subtitle={isLiveWorkspace ? `${liveWastedPlates} plates discarded` : 'Demo estimate'}
          icon={Trash2}
          tone="rose"
        />
        <StatCard
          title={isLiveWorkspace ? 'Utilization Rate' : 'Waste Reduction'}
          value={isLiveWorkspace ? `${liveSavingsPct}%` : `${CANTEEN_DEMO.kpis.wasteReductionPct}%`}
          subtitle={isLiveWorkspace ? `Waste: ${liveWastePct}%` : 'vs. prior week (demo)'}
          icon={Percent}
          tone="amber"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B]">Daily Sales Chart</h2>
          <p className="text-xs text-[#64748B] mb-4">Meals sold per day</p>
          <div className="h-64">
            {dailySalesData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                No daily sales recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySalesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <Tooltip />
                  <Bar dataKey="sold" name="Meals Sold" fill="#10B981" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B]">Actual vs Planned Demand</h2>
          <p className="text-xs text-[#64748B] mb-4">
            {isLiveWorkspace ? 'Actual sales vs +5% historical baseline' : 'Demo actual vs forecast baseline'}
          </p>
          <div className="h-64">
            {actualVsPredicted.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                Record sales to compare actual vs planned demand.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={actualVsPredicted}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="actual" name="Actual Sold" stroke="#34D399" strokeWidth={2.5} dot={{ r: 4, fill: '#10B981' }} />
                  <Line type="monotone" dataKey="planned" name="Baseline Plan" stroke="#A5B4CC" strokeWidth={2} strokeDasharray="5 5" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Most Wasted + Recommendations */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B] mb-1">Most Wasted Food Items</h2>
          <p className="text-xs text-[#64748B] mb-4">Highest discarded items by volume</p>
          {mostWasted.length === 0 ? (
            <p className="text-sm text-[#64748B] py-8 text-center">No food waste recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {mostWasted.map((row) => (
                <li
                  key={row.item}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1E293B]">{row.item}</p>
                    <p className="text-xs text-[#64748B]">{row.plates} plates</p>
                  </div>
                  <Badge label={`${row.wasteKg} kg`} tone="rose" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#059669]" />
                Today&apos;s Preparation Recommendations
              </h2>
              <p className="text-xs text-[#64748B]">Suggested batch quantities from historical sales averages</p>
            </div>
            <Link to="../recommendations" className="text-xs font-semibold text-[#059669] hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-3 py-2.5">Food Item</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Recommended</th>
                  <th className="px-3 py-2.5">Previous Waste</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recommendations.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-[#1E293B]">{rec.item}</td>
                    <td className="px-3 py-2.5 text-[#64748B]">{rec.mealType}</td>
                    <td className="px-3 py-2.5 font-bold text-[#059669]">{rec.recommended} plates</td>
                    <td className="px-3 py-2.5 text-[#64748B]">{rec.previousWaste} plates</td>
                    <td className="px-3 py-2.5">
                      <Badge
                        label={rec.action}
                        tone={/reduce|trim/i.test(rec.action) ? 'amber' : 'emerald'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
