import { useState } from 'react';
import { Calculator, Info, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { FoodItemSelector } from '../../components/FoodItemSelector';
import { PageHeader } from '../../components/PageHeader';
import { getCatalogForPortal } from '../../config/datasetCatalog';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, retailerApi, type RetailerBulkPredictionRow } from '../../services/api';

export function RetailerForecasting({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { showToast } = useToast();
  const catalog = getCatalogForPortal('retailer');

  const [expectedCustomers, setExpectedCustomers] = useState('250');
  const [predictionDate, setPredictionDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [selectedKeys, setSelectedKeys] = useState<string[]>(catalog.slice(0, 4).map((c) => c.key));
  const [loading, setLoading] = useState(false);
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const [results, setResults] = useState<RetailerBulkPredictionRow[]>([]);

  const handlePredict = async () => {
    if (selectedKeys.length === 0) {
      showToast('error', 'Select at least one product to forecast.');
      return;
    }
    const cust = Number(expectedCustomers);
    if (!expectedCustomers || Number.isNaN(cust) || cust <= 0) {
      showToast('error', 'Enter a valid expected store customer count.');
      return;
    }
    setLoading(true);
    try {
      const names = Array.from(
        new Set(catalog.filter((c) => selectedKeys.includes(c.key)).map((c) => c.name))
      );
      const res = await retailerApi.predictBulk({
        product_names: names,
        prediction_date: predictionDate,
        expected_customers: Math.round(cust),
        save: isLiveWorkspace,
      });
      setModelVersion(res.model_version);
      setResults(res.results);
      showToast(
        'success',
        `Generated ML purchase forecasts for ${res.results.length} product(s)${res.saved_count > 0 ? ` (${res.saved_count} saved)` : ''}.`
      );
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Demand Forecasting & Purchasing"
        subtitle="ML-powered grocery demand and purchasing recommendations using the verified 326,310-row Grocery Retailer model (SKU-native units, zero stock leakage)."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 glass-card p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#C084FC]" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">Product Purchasing Input</h2>
              <p className="text-xs text-[#A5B4CC]">Select one, multiple, or all 48 products (PRD_001–PRD_048)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Expected Customers</label>
              <input
                type="number"
                min={1}
                value={expectedCustomers}
                onChange={(e) => setExpectedCustomers(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Prediction Date</label>
              <input
                type="date"
                value={predictionDate}
                onChange={(e) => setPredictionDate(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-[#A5B4CC] flex items-start gap-2">
            <Info className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#F8FAFC]">AI Buffer (%)</strong> is estimated per product from historical validation residuals. Available stock is kept separate in Stock Management.
            </span>
          </div>

          <FoodItemSelector
            portalType="retailer"
            multiSelect
            selectedKeys={selectedKeys}
            onChangeSelectedKeys={setSelectedKeys}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => void handlePredict()}
            className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
            {loading ? 'Forecasting...' : `Predict Demand for Selected Products (${selectedKeys.length})`}
          </button>
        </section>

        <section className="xl:col-span-7 glass-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C084FC]" />
              <h3 className="text-base font-bold text-[#F8FAFC]">Purchasing Recommendations</h3>
            </div>
            {modelVersion && (
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-[#A5B4CC]">
                retailer_demand_rate_ml v{modelVersion}
              </span>
            )}
          </div>

          {results.length === 0 ? (
            <div className="rounded-xl bg-white/5 border border-white/10 p-10 text-center text-sm text-[#A5B4CC]">
              Select grocery products and click <strong className="text-[#F8FAFC]">Predict Demand</strong> to view unit-accurate purchasing recommendations.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-sm min-w-[660px]">
                <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Predicted Demand</th>
                    <th className="px-4 py-3 text-right" style={{ backgroundColor: 'var(--portal-soft)', color: '#C084FC' }}>
                      AI Buffer (%)
                    </th>
                    <th className="px-4 py-3 text-right">Buffer Quantity</th>
                    <th className="px-4 py-3 text-right">Recommended Purchase</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {results.map((r) => (
                    <tr key={r.product_name} className="hover:bg-white/5">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#F8FAFC]">{r.product_name}</div>
                        <div className="text-[11px] text-[#A5B4CC] font-mono">
                          {r.product_code ?? '—'} • {r.unit}
                        </div>
                        {r.warning && <p className="text-[11px] text-amber-300 mt-0.5">{r.warning}</p>}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC]">
                        {r.predicted_demand !== null ? `${r.predicted_demand} ${r.unit}` : '—'}
                      </td>
                      <td
                        className="px-4 py-3 text-right tabular-nums font-semibold"
                        style={{ backgroundColor: 'var(--portal-soft)', color: '#C084FC' }}
                        title={r.buffer_basis ?? undefined}
                      >
                        {r.ai_buffer_percentage !== null ? `${r.ai_buffer_percentage}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC]">
                        {r.buffer_quantity !== null ? `+${r.buffer_quantity} ${r.unit}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-[#C084FC]">
                        {r.recommended_purchase !== null ? `${r.recommended_purchase} ${r.unit}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={r.status} tone={r.status === 'Ready' ? 'emerald' : 'amber'} />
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
