import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BedDouble,
  CalendarCheck2,
  ChefHat,
  Loader2,
  Percent,
  Save,
  Trash2,
  Utensils,
} from 'lucide-react';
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
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, portalsApi } from '../../services/api';
import type { HostelSummary } from '../../types';

export function HostelDashboardPage() {
  const { preparations, sales, wasteRecords } = useAppData();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<HostelSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [residentInput, setResidentInput] = useState('0');
  const [savingResidents, setSavingResidents] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const data = await portalsApi.hostelSummary();
      setSummary(data);
      setResidentInput(String(data.total_residents));
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, preparations.length, sales.length, wasteRecords.length]);

  const handleSaveResidents = async (e: FormEvent) => {
    e.preventDefault();
    const count = Number(residentInput);
    if (!Number.isInteger(count) || count < 0) {
      showToast('error', 'Enter a valid non-negative resident count.');
      return;
    }
    setSavingResidents(true);
    try {
      await portalsApi.updateHostelResidents(count);
      showToast('success', `Hostel resident count updated to ${count}.`);
      await loadSummary();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSavingResidents(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
        <p className="text-sm font-medium">Loading Hostel Portal dashboard...</p>
      </div>
    );
  }

  const d = summary ?? {
    portal: 'hostel' as const,
    organization_name: '',
    total_residents: 0,
    todays_expected_meals: 0,
    todays_prepared_meals: 0,
    meals_prepared: 0,
    meals_consumed: 0,
    remaining_food: 0,
    total_food_wasted: 0,
    total_leftover: 0,
    food_waste_percentage: 0,
    meal_wise_consumption: [],
  };

  return (
    <div>
      <PageHeader
        title="Hostel Mess Dashboard"
        subtitle={`Track residents, breakfast/lunch/snacks/dinner preparation, consumption, and waste for ${d.organization_name}.`}
      />

      {/* Resident Count Updater */}
      <form
        onSubmit={(e) => void handleSaveResidents(e)}
        className="mb-6 bg-white rounded-2xl border border-teal-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <BedDouble className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Student / Resident Count</p>
            <p className="text-xs text-slate-500">
              Used to calculate today&rsquo;s expected meals (residents × 3 main meals).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="resident-count" className="sr-only">
            Total residents
          </label>
          <input
            id="resident-count"
            type="number"
            min="0"
            step="1"
            value={residentInput}
            onChange={(e) => setResidentInput(e.target.value)}
            className="w-28 px-3 py-2 text-sm rounded-xl border border-slate-300 tabular-nums"
          />
          <button
            type="submit"
            disabled={savingResidents}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
          >
            {savingResidents ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Update
          </button>
        </div>
      </form>

      {/* 6 Hostel KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Hostel Residents"
          value={d.total_residents.toLocaleString()}
          subtitle="Active mess residents"
          icon={BedDouble}
          tone="emerald"
        />
        <StatCard
          title="Today's Expected Meals"
          value={d.todays_expected_meals.toLocaleString()}
          subtitle={`${d.todays_prepared_meals} prepared today`}
          icon={CalendarCheck2}
          tone="sky"
        />
        <StatCard
          title="Meals Prepared"
          value={`${d.meals_prepared.toLocaleString()} meals`}
          subtitle="Total recorded prep"
          icon={ChefHat}
          tone="navy"
        />
        <StatCard
          title="Meals Consumed"
          value={`${d.meals_consumed.toLocaleString()} meals`}
          subtitle="Total recorded consumption"
          icon={Utensils}
          tone="emerald"
        />
        <StatCard
          title="Remaining Food"
          value={`${d.remaining_food.toLocaleString()} meals`}
          subtitle={`${d.total_leftover} logged as leftover`}
          icon={Trash2}
          tone="amber"
        />
        <StatCard
          title="Food Waste Percentage"
          value={`${d.food_waste_percentage}%`}
          subtitle={`${d.total_food_wasted} wasted`}
          icon={Percent}
          tone="rose"
        />
      </div>

      {/* Meal-Wise Consumption Chart */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Meal-Wise Consumption</h2>
          <p className="text-xs text-slate-500">Prepared vs. consumed across Breakfast, Lunch, Snacks, and Dinner</p>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.meal_wise_consumption} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="meal_type" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#fff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="prepared" name="Meals Prepared" fill="#0f172a" radius={[6, 6, 0, 0]} />
              <Bar dataKey="consumed" name="Meals Consumed" fill="#0d9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
