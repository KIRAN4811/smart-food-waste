import { useState } from 'react';
import { Calculator, Info, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import { getCatalogForPortal } from '../config/datasetCatalog';
import { getApiErrorMessage, predictionsApi, type MLPredictionItemResult } from '../services/api';
import type { OrganizationType } from '../types';
import { Badge } from './Badge';
import { FoodItemSelector } from './FoodItemSelector';
import { PageHeader } from './PageHeader';

interface DemoDemandViewProps {
  portalType: OrganizationType;
  portalName: string;
  accentHex: string;
}

function getTomorrowIso(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function DemoDemandView({ portalType, portalName, accentHex }: DemoDemandViewProps) {
  const catalog = getCatalogForPortal(portalType);
  const [people, setPeople] = useState('200');
  const [predictionDate, setPredictionDate] = useState(getTomorrowIso);
  const [selectedKeys, setSelectedKeys] = useState<string[]>(
    catalog.slice(0, 3).map((c) => c.key)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modelMeta, setModelMeta] = useState<{
    model_name: string | null;
    model_version: string | null;
    algorithm: string | null;
    buffer_method: string | null;
  } | null>(null);
  const [results, setResults] = useState<MLPredictionItemResult[]>([]);

  const handlePredictBatch = async () => {
    if (selectedKeys.length === 0) {
      setError('Please select at least one item before running predictions.');
      return;
    }
    const numPeople = Number(people);
    if (!people || Number.isNaN(numPeople) || numPeople <= 0) {
      setError('Enter a valid expected customer/guest count greater than 0.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const selectedNames = Array.from(
        new Set(catalog.filter((c) => selectedKeys.includes(c.key)).map((c) => c.name))
      );
      const res = await predictionsApi.bulk({
        sector: portalType,
        item_names: selectedNames,
        prediction_date: predictionDate,
        expected_people: Math.round(numPeople),
        save: false,
      });
      setModelMeta({
        model_name: res.model_name,
        model_version: res.model_version,
        algorithm: res.algorithm,
        buffer_method: res.buffer_method,
      });
      setResults(res.results);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to generate ML demand predictions.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${portalName} — Smart Demand Prediction`}
        subtitle={`Real ML demand forecasts with item-specific AI-generated uncertainty buffers across the verified ${portalType === 'hostel' ? 'Hotel/Hostel' : portalType} catalog (${catalog.length} items).`}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 glass-card p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5" style={{ color: accentHex }} />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">Multi-Item ML Forecast Input</h2>
              <p className="text-xs text-[#A5B4CC]">
                Choose one, multiple, or all {catalog.length} items for {portalName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Expected {portalType === 'retailer' ? 'Customers' : 'People'}
              </label>
              <input
                type="number"
                min={1}
                value={people}
                onChange={(e) => setPeople(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Prediction Date
              </label>
              <input
                type="date"
                value={predictionDate}
                onChange={(e) => setPredictionDate(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-[#A5B4CC] flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accentHex }} />
            <span>
              <strong className="text-[#F8FAFC]">AI Buffer (%)</strong> is estimated automatically by the backend for each item using historical validation residuals — no manual percentage input is required.
            </span>
          </div>

          <FoodItemSelector
            portalType={portalType}
            multiSelect
            selectedKeys={selectedKeys}
            onChangeSelectedKeys={setSelectedKeys}
          />

          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handlePredictBatch()}
            className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <TrendingUp className="w-4 h-4" />
            )}
            {loading
              ? 'Running ML Model...'
              : `Predict Demand for Selected Items (${selectedKeys.length})`}
          </button>
        </div>

        <div className="xl:col-span-7 glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 shrink-0" style={{ color: accentHex }} />
              <h3 className="text-base font-bold text-[#F8FAFC]">Prediction Results Table</h3>
            </div>
            {modelMeta?.model_name && (
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-[#A5B4CC]">
                {modelMeta.model_name} v{modelMeta.model_version}
              </span>
            )}
          </div>

          {results.length === 0 ? (
            <div className="rounded-xl bg-white/5 border border-white/10 p-8 text-center text-sm text-[#A5B4CC]">
              Select items on the left and click{' '}
              <strong className="text-[#F8FAFC]">Predict Demand for Selected Items</strong>{' '}
              to compute ML demand, item-specific AI Buffer (%), Buffer Quantity, and Recommended Preparation.
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-[#A5B4CC]">
                Model: <strong className="text-[#F8FAFC]">{modelMeta?.algorithm}</strong>
                {modelMeta?.buffer_method && (
                  <>
                    {' '}• Buffer method: <strong className="text-[#F8FAFC]">{modelMeta.buffer_method}</strong>
                  </>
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
                        style={{ backgroundColor: 'var(--portal-soft)', color: accentHex }}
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
                    {results.map((row) => (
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
                        <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC] font-medium">
                          {row.predicted_demand !== null ? row.predicted_demand : '—'}
                        </td>
                        <td
                          className="px-4 py-3 text-right tabular-nums font-semibold"
                          style={{ backgroundColor: 'var(--portal-soft)', color: accentHex }}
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
                                : row.status === 'Insufficient Data'
                                  ? 'amber'
                                  : 'rose'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
