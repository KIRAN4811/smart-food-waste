import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  History,
  Info,
  Loader2,
  Trash2,
  TrendingUp,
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
import { Badge, statusTone } from '../components/Badge';
import { FoodItemSelector } from '../components/FoodItemSelector';
import { PageHeader } from '../components/PageHeader';
import { TableCard } from '../components/TableCard';
import { getCatalogForPortal } from '../config/datasetCatalog';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { demandApi, getApiErrorMessage, predictionsApi } from '../services/api';
import type {
  DemandForecastResponse,
  DemandPredictionRecord,
  HistoricalPeriod,
  MealType,
  OrganizationType,
} from '../types';

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const PERIOD_OPTIONS: Array<{ value: HistoricalPeriod; label: string }> = [
  { value: 7, label: 'Last 7 days' },
  { value: 15, label: 'Last 15 days' },
  { value: 30, label: 'Last 30 days' },
];

function getTomorrowIso(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function DemandPredictionPage({
  portalType = 'canteen',
}: {
  portalType?: OrganizationType;
}) {
  const { foods } = useAppData();
  const { showToast } = useToast();
  const catalog = getCatalogForPortal(portalType);

  const [expectedPeople, setExpectedPeople] = useState('200');
  const [selectedCatalogKeys, setSelectedCatalogKeys] = useState<string[]>(
    catalog[0] ? [catalog[0].key] : []
  );
  const [mealType, setMealType] = useState<MealType>('Lunch');
  const [predictionDate, setPredictionDate] = useState(getTomorrowIso);
  const [historicalPeriod, setHistoricalPeriod] = useState<HistoricalPeriod>(30);
  const [plannedPreparation, setPlannedPreparation] = useState('');

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<DemandForecastResponse | null>(null);
  const [batchMeta, setBatchMeta] = useState<{
    model_name: string | null;
    model_version: string | null;
    algorithm: string | null;
    buffer_method: string | null;
  } | null>(null);
  const [batchResults, setBatchResults] = useState<
    Array<{
      food_id: number | null;
      food_item: string;
      meal_type: string;
      unit: string | null;
      predicted_demand: number | null;
      ai_buffer_percentage: number | null;
      buffer_quantity: number | null;
      recommended_preparation_quantity: number | null;
      buffer_basis: string | null;
      status: string;
      warning: string | null;
    }>
  >([]);
  const [history, setHistory] = useState<DemandPredictionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const selectedCatalogItems = catalog.filter((c) => selectedCatalogKeys.includes(c.key));
  const selectedCatalogItem = selectedCatalogItems[0] ?? null;

  useEffect(() => {
    if (selectedCatalogItem?.mealTypes && !selectedCatalogItem.mealTypes.includes(mealType)) {
      setMealType(selectedCatalogItem.mealTypes[0]);
    }
  }, [selectedCatalogItem, mealType]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const rows = await demandApi.history({ limit: 50 });
      setHistory(rows);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const validateInputs = (): boolean => {
    const next: Record<string, string> = {};
    const people = Number(expectedPeople);
    if (!expectedPeople || Number.isNaN(people) || !Number.isInteger(people) || people <= 0) {
      next.expectedPeople = 'Enter a whole number of people greater than 0.';
    }
    if (selectedCatalogKeys.length === 0) {
      next.foodId = 'Please select at least one food item.';
    }
    if (!predictionDate) next.predictionDate = 'Please select a prediction date.';
    if (plannedPreparation.trim() !== '') {
      const pp = Number(plannedPreparation);
      if (Number.isNaN(pp) || pp < 0) {
        next.plannedPreparation = 'Planned preparation must be 0 or greater.';
      }
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateInputs()) return;
    setPredicting(true);
    try {
      const selectedNames = Array.from(
        new Set(selectedCatalogItems.map((item) => item.name))
      );

      // Primary: real ML model + empirically derived per-item AI Buffer (%)
      const mlRes = await predictionsApi.bulk({
        sector: portalType,
        item_names: selectedNames,
        prediction_date: predictionDate,
        expected_people: Number(expectedPeople),
        meal_type: mealType,
        save: false,
      });

      setBatchMeta({
        model_name: mlRes.model_name,
        model_version: mlRes.model_version,
        algorithm: mlRes.algorithm,
        buffer_method: mlRes.buffer_method,
      });
      setBatchResults(
        mlRes.results.map((r) => {
          const matchedFood = foods.find(
            (f) => f.name.trim().toLowerCase() === r.food_item.trim().toLowerCase()
          );
          return {
            food_id: matchedFood?.id ?? null,
            food_item: r.food_item,
            meal_type: r.meal_type ?? mealType,
            unit: r.unit,
            predicted_demand: r.predicted_demand,
            ai_buffer_percentage: r.ai_buffer_percentage,
            buffer_quantity: r.buffer_quantity,
            recommended_preparation_quantity: r.recommended_preparation_quantity,
            buffer_basis: r.buffer_basis,
            status: r.status,
            warning: r.warning,
          };
        })
      );

      // If exactly one item is selected AND exists in local SQLite foods, also compute SQLite breakdown card
      if (selectedNames.length === 1) {
        const dbFood = foods.find(
          (f) => f.name.trim().toLowerCase() === selectedNames[0].trim().toLowerCase()
        );
        if (dbFood) {
          const singleRes = await demandApi.forecast({
            expected_people: Number(expectedPeople),
            food_id: dbFood.id,
            meal_type: mealType,
            prediction_date: predictionDate,
            historical_period: historicalPeriod,
            planned_preparation:
              plannedPreparation.trim() !== '' ? Number(plannedPreparation) : undefined,
          });
          setResult(singleRes);
        } else {
          setResult(null);
        }
      } else {
        setResult(null);
      }

      showToast(
        'success',
        `Generated ML demand predictions for ${mlRes.total_items} item(s) using ${mlRes.model_name ?? 'RandomForest'}.`
      );
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setPredicting(false);
    }
  };

  const handleSaveBatch = async () => {
    const selectedNames = Array.from(
      new Set(batchResults.filter((r) => r.predicted_demand !== null).map((r) => r.food_item))
    );
    if (selectedNames.length === 0) return;
    setSaving(true);
    try {
      const savedRes = await predictionsApi.bulk({
        sector: portalType,
        item_names: selectedNames,
        prediction_date: predictionDate,
        expected_people: Number(expectedPeople),
        meal_type: mealType,
        save: true,
      });
      showToast('success', `Saved ${savedRes.saved_count} ML prediction(s) with AI Buffer (%) and model version.`);
      await loadHistory();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrediction = async () => {
    if (
      !result ||
      result.recommended_plates === null ||
      result.historical_demand_rate === null ||
      result.base_plates === null
    ) {
      return;
    }
    setSaving(true);
    try {
      await demandApi.save({
        prediction_date: result.prediction_date,
        food_id: result.food_id,
        meal_type: result.meal_type,
        expected_people: result.expected_people,
        historical_demand_rate: result.historical_demand_rate,
        base_plates: result.base_plates,
        recommended_plates: result.recommended_plates,
        calculation_method: result.calculation_method,
      });
      showToast('success', 'Prediction saved to SQLite history.');
      await loadHistory();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePrediction = async (id: number) => {
    try {
      await demandApi.remove(id);
      showToast('success', 'Saved prediction deleted.');
      await loadHistory();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Smart Demand Prediction"
        subtitle="Calculate recommended plate preparation from expected attendance and historical demand rates."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mb-6">
        {/* Input Form */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs h-fit">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Plate Calculator</h2>
              <p className="text-xs text-slate-500">Uses SQLite historical math (ML-ready service)</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="dp-people" className="block text-sm font-medium text-slate-700 mb-1">
                  Expected People <span className="text-rose-500">*</span>
                </label>
                <input
                  id="dp-people"
                  type="number"
                  min="1"
                  step="1"
                  value={expectedPeople}
                  onChange={(e) => {
                    setExpectedPeople(e.target.value);
                    setFormErrors((prev) => ({ ...prev, expectedPeople: '' }));
                  }}
                  placeholder="e.g., 200"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                />
                {formErrors.expectedPeople && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.expectedPeople}</p>
                )}
              </div>

              <div>
                <label htmlFor="dp-date" className="block text-sm font-medium text-slate-700 mb-1">
                  Prediction Date <span className="text-rose-500">*</span>
                </label>
                <input
                  id="dp-date"
                  type="date"
                  value={predictionDate}
                  onChange={(e) => setPredictionDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                />
                {formErrors.predictionDate && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.predictionDate}</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <FoodItemSelector
                portalType={portalType}
                multiSelect
                selectedKeys={selectedCatalogKeys}
                onChangeSelectedKeys={(keys) => {
                  setSelectedCatalogKeys(Array.from(new Set(keys)));
                  setFormErrors((prev) => ({ ...prev, foodId: '' }));
                }}
              />
              {formErrors.foodId && (
                <p className="text-xs text-amber-300 bg-amber-500/12 border border-amber-400/30 rounded-xl px-3 py-2">
                  {formErrors.foodId}
                </p>
              )}

              <div>
                <label htmlFor="dp-meal" className="block text-sm font-medium text-slate-200 mb-1">
                  Meal Type <span className="text-rose-400">*</span>
                </label>
                <select
                  id="dp-meal"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-white/15 bg-slate-900 text-slate-100"
                >
                  {(selectedCatalogItem?.mealTypes ?? MEAL_TYPES).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-[#A5B4CC] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--portal-secondary)' }} />
              <span>
                <strong className="text-[#F8FAFC]">AI Buffer (%)</strong> is calculated automatically per item from historical validation errors — no manual entry needed.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="dp-period" className="block text-sm font-medium text-slate-700 mb-1">
                  Historical Period
                </label>
                <select
                  id="dp-period"
                  value={historicalPeriod}
                  onChange={(e) => setHistoricalPeriod(Number(e.target.value) as HistoricalPeriod)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="dp-planned" className="block text-sm font-medium text-slate-700 mb-1">
                  Planned Prep (optional)
                </label>
                <input
                  id="dp-planned"
                  type="number"
                  min="0"
                  step="1"
                  value={plannedPreparation}
                  onChange={(e) => setPlannedPreparation(e.target.value)}
                  placeholder="Compare plates"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                />
                {formErrors.plannedPreparation && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.plannedPreparation}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={predicting}
              className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold disabled:opacity-60 transition cursor-pointer"
            >
              {predicting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <TrendingUp className="w-4 h-4" />
              )}
              {predicting
                ? 'Calculating Predictions...'
                : `Predict Demand for Selected Items (${selectedCatalogKeys.length})`}
            </button>
          </form>
        </section>

        {/* Prediction Result Dashboard */}
        <section className="xl:col-span-7 space-y-6">
          {batchResults.length > 0 && (
            <div className="glass-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    Prediction Results Table ({batchResults.length} items)
                  </h2>
                  <p className="text-xs text-[#A5B4CC]">
                    {batchMeta?.model_name
                      ? `${batchMeta.model_name} v${batchMeta.model_version} (${batchMeta.algorithm})`
                      : 'Live values fetched from trained ML model'}
                    {batchMeta?.buffer_method ? ` • ${batchMeta.buffer_method}` : ''}
                  </p>
                </div>
                {batchResults.some((r) => r.predicted_demand !== null) && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveBatch()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookmarkCheck className="w-3.5 h-3.5" />}
                    Save Predictions
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-sm min-w-[760px]">
                  <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Food Item</th>
                      <th className="px-4 py-3 text-right">Predicted Demand</th>
                      <th
                        className="px-4 py-3 text-right"
                        style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-secondary)' }}
                      >
                        <span className="inline-flex items-center justify-end gap-1">
                          AI Buffer (%)
                          <span
                            className="relative group inline-flex items-center cursor-help normal-case"
                            tabIndex={0}
                            aria-label="How AI Buffer is calculated"
                          >
                            <Info className="w-3.5 h-3.5" />
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity absolute right-0 top-full mt-2 w-64 rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-[11px] font-normal text-slate-200 shadow-xl z-30 text-left">
                              Automatically estimated by AI from unseen historical validation residuals (80th percentile shortfall). Each item receives its own uncertainty-based margin.
                            </span>
                          </span>
                        </span>
                      </th>
                      <th className="px-4 py-3 text-right">Buffer Quantity</th>
                      <th className="px-4 py-3 text-right">
                        {portalType === 'retailer'
                          ? 'Recommended Purchasing Qty'
                          : 'Recommended Preparation'}
                      </th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {batchResults.map((row) => (
                      <tr key={row.food_item} className="hover:bg-white/5">
                        <td className="px-4 py-3 font-semibold text-[#F8FAFC]">
                          <div>
                            {row.food_item}
                            {row.unit && (
                              <span className="ml-1.5 text-[11px] font-normal text-[#A5B4CC]">
                                ({row.unit})
                              </span>
                            )}
                          </div>
                          {row.warning && (
                            <p className="text-[11px] font-normal text-amber-300 mt-0.5">
                              {row.warning}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC]">
                          {row.predicted_demand !== null ? row.predicted_demand : '—'}
                        </td>
                        <td
                          className="px-4 py-3 text-right tabular-nums font-semibold"
                          style={{ backgroundColor: 'var(--portal-soft)', color: 'var(--portal-secondary)' }}
                          title={row.buffer_basis ?? undefined}
                        >
                          {row.ai_buffer_percentage !== null ? `${row.ai_buffer_percentage}%` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC]">
                          {row.buffer_quantity !== null ? `+${row.buffer_quantity}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-bold text-[#F8FAFC]">
                          {row.recommended_preparation_quantity !== null
                            ? row.recommended_preparation_quantity
                            : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            label={row.status}
                            tone={
                              row.status === 'Ready'
                                ? 'emerald'
                                : row.status === 'Shortage Risk'
                                  ? 'rose'
                                  : 'amber'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!result ? (
            batchResults.length === 0 && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-10 shadow-xs text-center flex flex-col items-center justify-center min-h-[320px]">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                  <Calculator className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900">Ready to Calculate</h2>
                <p className="text-sm text-slate-500 mt-1 max-w-md">
                  Select one or more food items, enter expected attendance, and click{' '}
                  <strong>Predict Demand for Selected Items</strong>.
                </p>
              </div>
            )
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
              {result.warning && (
                <div
                  role="alert"
                  className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-sm text-amber-900"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{result.warning}</span>
                </div>
              )}

              {/* Hero Recommendation Card */}
              <div className="rounded-xl bg-[#059669] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
                    Final Recommended Plates
                  </p>
                  <p className="text-4xl sm:text-5xl font-bold mt-1 tabular-nums">
                    {result.recommended_plates !== null ? `${result.recommended_plates} plates` : '—'}
                  </p>
                  <p className="text-sm text-emerald-100 mt-1">
                    {result.food_item} • {result.meal_type} • {result.prediction_date}
                  </p>
                </div>
                <div className="flex flex-col items-start sm:items-end gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#047857] border border-emerald-400 text-xs font-medium text-white">
                    {result.calculation_method}
                  </span>
                  {result.recommended_plates !== null && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSavePrediction()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-emerald-700 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-60 transition cursor-pointer shadow-xs"
                    >
                      {saving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      )}
                      Save Prediction
                    </button>
                  )}
                </div>
              </div>

              {/* Calculation Breakdown Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                  <p className="text-xs text-slate-500">Expected People</p>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {result.expected_people}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                  <p className="text-xs text-slate-500">Demand Rate</p>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {result.historical_demand_rate !== null
                      ? `${Math.round(result.historical_demand_rate * 1000) / 10}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                  <p className="text-xs text-slate-500">Expected Plates</p>
                  <p className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                    {result.base_plates !== null ? result.base_plates : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                  <p className="text-xs text-slate-500">Avg. Daily Sales</p>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {result.average_daily_sales !== null ? `${result.average_daily_sales}` : '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-4 flex items-start gap-2.5 text-sm text-slate-700">
                <Info className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <p>{result.explanation}</p>
              </div>

              {result.comparison_message && (
                <div
                  role="alert"
                  className={`rounded-xl border p-4 flex items-start gap-2.5 text-sm ${
                    result.comparison_status === 'shortage'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : result.comparison_status === 'surplus'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {result.comparison_status === 'balanced' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        result.comparison_status === 'shortage' ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    />
                  )}
                  <span className="font-medium">{result.comparison_message}</span>
                </div>
              )}
            </div>
          )}

          {result && result.historical_comparison.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Historical Sales vs. Attendance ({result.food_item})
                </h2>
                <p className="text-xs text-slate-500">
                  {result.records_analyzed} matching record(s)
                  {result.weekday_matched ? ' (weekday-matched)' : ''} in last {result.historical_period} days
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.historical_comparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickLine={false}
                      tickFormatter={(v: string) => v.slice(5)}
                    />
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
                    <Bar dataKey="customer_count" name="Customers" fill="#0f172a" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="quantity_sold" name="Plates Sold" fill="#059669" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Saved Prediction History */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-semibold text-slate-900">Prediction History</h2>
        </div>

        <TableCard label="Saved demand prediction history">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Food Item</th>
                <th className="px-4 py-3.5">Meal</th>
                <th className="px-4 py-3.5 text-right">Predicted</th>
                <th className="px-4 py-3.5 text-right">AI Buffer (%)</th>
                <th className="px-4 py-3.5 text-right">Buffer Qty</th>
                <th className="px-4 py-3.5 text-right">Recommended</th>
                <th className="px-4 py-3.5">Model Ver</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {historyLoading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                    Loading prediction history...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                    No saved predictions yet. Calculate a forecast above and click &ldquo;Save Predictions&rdquo;.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {item.prediction_date}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {item.food_name ?? `Food #${item.food_id}`}
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={item.meal_type} tone={statusTone(item.meal_type)} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{item.base_plates}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-emerald-700">
                      {item.buffer_percentage != null ? `${item.buffer_percentage}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.buffer_plates != null ? `+${item.buffer_plates}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-emerald-700">
                      {item.recommended_plates}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {item.model_version ? `v${item.model_version}` : item.calculation_method}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeletePrediction(item.id)}
                        aria-label={`Delete prediction ${item.id}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableCard>
      </section>
    </div>
  );
}
