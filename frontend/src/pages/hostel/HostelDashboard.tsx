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
import { Coffee, Moon, Sun, Trash2, Users, UtensilsCrossed } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { HOSTEL_DEMO } from '../../data/portalDemoData';
import { portalsApi } from '../../services/api';
import type { HostelSummary } from '../../types';

interface HostelDashboardProps {
  isLiveWorkspace: boolean;
}

export function HostelDashboard({ isLiveWorkspace }: HostelDashboardProps) {
  const [summary, setSummary] = useState<HostelSummary | null>(null);

  useEffect(() => {
    if (!isLiveWorkspace) return;
    portalsApi
      .hostelSummary()
      .then((res) => setSummary(res))
      .catch(() => setSummary(null));
  }, [isLiveWorkspace]);

  const registered = isLiveWorkspace ? summary?.total_residents ?? 0 : HOSTEL_DEMO.kpis.registeredStudents;
  const expectedMeals = isLiveWorkspace ? summary?.todays_expected_meals ?? 0 : HOSTEL_DEMO.kpis.expectedMeals;
  const dailyWasteKg = isLiveWorkspace
    ? Number(((summary?.total_food_wasted ?? 0) * 0.25).toFixed(1))
    : HOSTEL_DEMO.kpis.dailyWasteKg;

  const liveMealMap = new Map(
    (summary?.meal_wise_consumption ?? []).map((m) => [m.meal_type, m])
  );
  const breakfastDemand = isLiveWorkspace
    ? liveMealMap.get('Breakfast')?.prepared ?? 0
    : HOSTEL_DEMO.kpis.breakfastDemand;
  const lunchDemand = isLiveWorkspace
    ? liveMealMap.get('Lunch')?.prepared ?? 0
    : HOSTEL_DEMO.kpis.lunchDemand;
  const dinnerDemand = isLiveWorkspace
    ? liveMealMap.get('Dinner')?.prepared ?? 0
    : HOSTEL_DEMO.kpis.dinnerDemand;

  const forecastRows = isLiveWorkspace
    ? ['Breakfast', 'Lunch', 'Dinner'].map((meal) => {
        const entry = liveMealMap.get(meal);
        const prepared = entry?.prepared ?? 0;
        const consumed = entry?.consumed ?? 0;
        return {
          meal,
          expected: registered,
          prepared,
          avgLeftover: Math.max(0, prepared - consumed),
        };
      })
    : HOSTEL_DEMO.mealForecast;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Management Dashboard"
        subtitle={
          isLiveWorkspace
            ? 'Live hostel resident count, meal consumption, and waste metrics from SQLite.'
            : 'Previewing Hostel workspace with clearly labelled demonstration records.'
        }
        action={
          <Link
            to="../students"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition"
          >
            <Users className="w-4 h-4" />
            Manage Attendance
          </Link>
        }
      />

      {/* 6 Solid Blue/Neutral KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Total Registered Students"
          value={registered.toLocaleString()}
          subtitle={isLiveWorkspace ? 'Stored in organization settings' : 'Demo hostel capacity'}
          icon={Users}
          tone="blue"
        />
        <StatCard
          title="Expected Students for Meals"
          value={expectedMeals.toLocaleString()}
          subtitle="Total daily meal plates"
          icon={UtensilsCrossed}
          tone="navy"
        />
        <StatCard
          title="Breakfast Demand"
          value={`${breakfastDemand.toLocaleString()} plates`}
          subtitle="Morning mess count"
          icon={Coffee}
          tone="blue"
        />
        <StatCard
          title="Lunch Demand"
          value={`${lunchDemand.toLocaleString()} plates`}
          subtitle="Afternoon mess count"
          icon={Sun}
          tone="sky"
        />
        <StatCard
          title="Dinner Demand"
          value={`${dinnerDemand.toLocaleString()} plates`}
          subtitle="Evening mess count"
          icon={Moon}
          tone="navy"
        />
        <StatCard
          title="Daily Food Waste"
          value={`${dailyWasteKg} kg`}
          subtitle={isLiveWorkspace ? `${summary?.food_waste_percentage ?? 0}% waste rate` : 'Demo estimate'}
          icon={Trash2}
          tone="rose"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B]">Weekly Consumption Chart</h2>
          <p className="text-xs text-[#64748B] mb-4">
            {isLiveWorkspace
              ? 'Meal-wise preparation vs consumption from SQLite'
              : 'Demo breakfast, lunch, and dinner counts across the week'}
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {isLiveWorkspace ? (
                <BarChart data={summary?.meal_wise_consumption ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="meal_type" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="prepared" name="Prepared" fill="#3B82F6" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="consumed" name="Consumed" fill="#38BDF8" radius={[8, 8, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={HOSTEL_DEMO.weeklyConsumption}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#A5B4CC' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="breakfast" name="Breakfast" fill="#60A5FA" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="lunch" name="Lunch" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="dinner" name="Dinner" fill="#22D3EE" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1E293B]">Meal-wise Demand Forecast</h2>
          <p className="text-xs text-[#64748B] mb-4">Attendance-based planning recommendations</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-3 py-2.5">Meal Slot</th>
                  <th className="px-3 py-2.5">Expected</th>
                  <th className="px-3 py-2.5">Prepared</th>
                  <th className="px-3 py-2.5">Leftover</th>
                  <th className="px-3 py-2.5">Recommendation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forecastRows.map((row) => (
                  <tr key={row.meal} className="hover:bg-slate-50">
                    <td className="px-3 py-3 font-semibold text-[#1E293B]">{row.meal}</td>
                    <td className="px-3 py-3 tabular-nums text-[#64748B]">{row.expected}</td>
                    <td className="px-3 py-3 tabular-nums font-bold text-[#2563EB]">{row.prepared}</td>
                    <td className="px-3 py-3 tabular-nums text-[#64748B]">{row.avgLeftover}</td>
                    <td className="px-3 py-3">
                      <Badge
                        label={row.avgLeftover > 12 ? 'Trim batch slightly' : 'On target'}
                        tone={row.avgLeftover > 12 ? 'amber' : 'emerald'}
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
