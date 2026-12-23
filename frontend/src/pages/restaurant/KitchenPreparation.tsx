import { useCallback, useEffect, useState } from 'react';
import { ChefHat, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { DemoCrudModule } from '../../components/DemoCrudModule';
import { FoodItemSelector } from '../../components/FoodItemSelector';
import { PageHeader } from '../../components/PageHeader';
import { getCatalogForPortal } from '../../config/datasetCatalog';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, restaurantApi, type RestaurantKitchenPrep } from '../../services/api';

const PREP_STATUSES: RestaurantKitchenPrep['status'][] = ['Planned', 'Preparing', 'Ready', 'Completed'];

export function KitchenPreparation({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { showToast } = useToast();
  const catalog = getCatalogForPortal('restaurant');

  const [records, setRecords] = useState<RestaurantKitchenPrep[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [estimatedCustomers, setEstimatedCustomers] = useState('180');
  const [predictionDate, setPredictionDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [mealType, setMealType] = useState<'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner'>('Lunch');
  const [selectedKeys, setSelectedKeys] = useState<string[]>(catalog.slice(0, 3).map((c) => c.key));

  const loadKitchen = useCallback(async () => {
    if (!isLiveWorkspace) return;
    setLoading(true);
    try {
      const rows = await restaurantApi.listKitchen();
      setRecords(rows);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isLiveWorkspace, showToast]);

  useEffect(() => {
    void loadKitchen();
  }, [loadKitchen]);

  if (!isLiveWorkspace) {
    return (
      <DemoCrudModule
        title="Kitchen Preparation"
        subtitle="Schedule prep batches ahead of lunch and dinner rushes."
        accentHex="#EA580C"
        columns={[
          { key: 'dish', label: 'Prep Item' },
          { key: 'shift', label: 'Shift' },
          { key: 'qty', label: 'Planned Qty' },
          { key: 'status', label: 'Status', isBadge: true },
        ]}
        initialRows={[
          { id: 'k1', dish: 'Biryani Rice Base', shift: 'Lunch', qty: '12 kg', status: 'Ready' },
          { id: 'k2', dish: 'Makhani Gravy', shift: 'Dinner', qty: '8 L', status: 'Preparing' },
        ]}
        addFields={[
          { key: 'dish', label: 'Prep Item' },
          { key: 'shift', label: 'Shift', placeholder: 'Lunch / Dinner' },
          { key: 'qty', label: 'Planned Quantity' },
          { key: 'status', label: 'Status', placeholder: 'Scheduled' },
        ]}
      />
    );
  }

  const handleGenerate = async () => {
    if (selectedKeys.length === 0) {
      showToast('error', 'Select at least one dish to generate kitchen prep recommendations.');
      return;
    }
    const cust = Number(estimatedCustomers);
    if (!estimatedCustomers || Number.isNaN(cust) || cust <= 0) {
      showToast('error', 'Enter a valid estimated customer count.');
      return;
    }
    setGenerating(true);
    try {
      const itemNames = Array.from(
        new Set(catalog.filter((c) => selectedKeys.includes(c.key)).map((c) => c.name))
      );
      const res = await restaurantApi.generateKitchen({
        item_names: itemNames,
        prediction_date: predictionDate,
        estimated_customers: Math.round(cust),
        meal_type: mealType,
      });
      showToast(
        'success',
        `Saved ${res.created_count} AI kitchen preparation recommendation(s) to the database.`
      );
      await loadKitchen();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (id: number, status: RestaurantKitchenPrep['status']) => {
    try {
      await restaurantApi.updateKitchenStatus(id, status);
      setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      showToast('success', `Preparation #${id} marked ${status}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await restaurantApi.deleteKitchen(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      showToast('success', `Removed preparation #${id}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kitchen Preparation"
        subtitle="Generate and save AI-backed preparation plans using the trained Restaurant ML model and item-specific uncertainty buffers."
      />

      <section className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ChefHat className="w-5 h-5 text-[#FB923C]" />
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">Generate AI Preparation Plan</h2>
            <p className="text-xs text-[#A5B4CC]">
              Powered by restaurant_demand_ml — saves estimated customers, AI Buffer (%), and recommended prep to DB
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Estimated Customers</label>
            <input
              type="number"
              min={1}
              value={estimatedCustomers}
              onChange={(e) => setEstimatedCustomers(e.target.value)}
              className="glass-input w-full px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Preparation Date</label>
            <input
              type="date"
              value={predictionDate}
              onChange={(e) => setPredictionDate(e.target.value)}
              className="glass-input w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Meal Shift</label>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner')}
              className="glass-input w-full px-3.5 py-2 text-sm bg-slate-900"
            >
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Snacks">Snacks</option>
              <option value="Dinner">Dinner</option>
            </select>
          </div>
        </div>

        <FoodItemSelector
          portalType="restaurant"
          multiSelect
          selectedKeys={selectedKeys}
          onChangeSelectedKeys={setSelectedKeys}
        />

        <button
          type="button"
          disabled={generating}
          onClick={() => void handleGenerate()}
          className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating
            ? 'Generating & Saving...'
            : `Generate & Save Kitchen Plan (${selectedKeys.length} items)`}
        </button>
      </section>

      <section className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-[#F8FAFC]">Saved Preparation Recommendations ({records.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm min-w-[820px]">
            <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
              <tr>
                <th className="px-3.5 py-3">Date / Shift</th>
                <th className="px-3.5 py-3">Food Item</th>
                <th className="px-3.5 py-3 text-right">Est. Customers</th>
                <th className="px-3.5 py-3 text-right">Predicted Demand</th>
                <th className="px-3.5 py-3 text-right" style={{ backgroundColor: 'var(--portal-soft)', color: '#FB923C' }}>
                  AI Buffer (%)
                </th>
                <th className="px-3.5 py-3 text-right">Buffer Qty</th>
                <th className="px-3.5 py-3 text-right">Recommended Prep</th>
                <th className="px-3.5 py-3">Status</th>
                <th className="px-3.5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#A5B4CC]">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading kitchen plans...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#A5B4CC]">
                    No kitchen recommendations saved yet. Generate your first AI prep plan above.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-white/5">
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="text-[#F8FAFC] tabular-nums">{r.prediction_date}</div>
                      <div className="text-[11px] text-[#A5B4CC]">{r.meal_type}</div>
                    </td>
                    <td className="px-3.5 py-3 font-semibold text-[#F8FAFC]">
                      {r.food_item}
                      {r.model_version && (
                        <span className="ml-1.5 text-[10px] font-normal text-[#A5B4CC]">v{r.model_version}</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-[#A5B4CC]">{r.estimated_customers}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-[#F8FAFC]">{r.predicted_demand}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums font-semibold" style={{ backgroundColor: 'var(--portal-soft)', color: '#FB923C' }}>
                      {r.ai_buffer_percentage}%
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-[#F8FAFC]">+{r.buffer_quantity}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums font-bold text-[#F8FAFC]">{r.recommended_preparation}</td>
                    <td className="px-3.5 py-3">
                      <div className="flex flex-col gap-1">
                        <Badge
                          label={r.status}
                          tone={r.status === 'Completed' || r.status === 'Ready' ? 'emerald' : r.status === 'Preparing' ? 'amber' : 'sky'}
                        />
                        <select
                          value={r.status}
                          onChange={(e) => void handleStatusChange(r.id, e.target.value as RestaurantKitchenPrep['status'])}
                          className="glass-input px-2 py-1 text-[11px] bg-slate-900"
                        >
                          {PREP_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(r.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        aria-label={`Delete prep ${r.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
