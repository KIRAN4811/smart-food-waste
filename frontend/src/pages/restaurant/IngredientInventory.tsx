import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Boxes, Loader2, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { DemoCrudModule } from '../../components/DemoCrudModule';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, restaurantApi, type RestaurantIngredient } from '../../services/api';

export function IngredientInventory({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { showToast } = useToast();

  const [ingredients, setIngredients] = useState<RestaurantIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [lowOnly, setLowOnly] = useState(false);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [qty, setQty] = useState('');
  const [minLevel, setMinLevel] = useState('5');
  const [saving, setSaving] = useState(false);

  const [movementTarget, setMovementTarget] = useState<{
    ing: RestaurantIngredient;
    type: 'received' | 'used';
  } | null>(null);
  const [movementQty, setMovementQty] = useState('');
  const [movementNote, setMovementNote] = useState('');

  const loadIngredients = useCallback(async () => {
    if (!isLiveWorkspace) return;
    setLoading(true);
    try {
      const rows = await restaurantApi.listIngredients(lowOnly);
      setIngredients(rows);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isLiveWorkspace, lowOnly, showToast]);

  useEffect(() => {
    void loadIngredients();
  }, [loadIngredients]);

  if (!isLiveWorkspace) {
    return (
      <DemoCrudModule
        title="Ingredient Inventory"
        subtitle="Track kitchen ingredient stock quantities, minimum stock levels, and low-stock alerts."
        accentHex="#EA580C"
        columns={[
          { key: 'item', label: 'Ingredient' },
          { key: 'qty', label: 'Available Qty' },
          { key: 'min', label: 'Min Level' },
          { key: 'status', label: 'Status', isBadge: true },
        ]}
        initialRows={[
          { id: 'i1', item: 'Basmati Rice', qty: '45 kg', min: '15 kg', status: 'In Stock' },
          { id: 'i2', item: 'Cooking Oil', qty: '4 L', min: '10 L', status: 'Low Stock' },
        ]}
        addFields={[
          { key: 'item', label: 'Ingredient Name' },
          { key: 'qty', label: 'Available Quantity' },
          { key: 'min', label: 'Minimum Stock Level' },
          { key: 'status', label: 'Status', placeholder: 'In Stock' },
        ]}
      />
    );
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || qty.trim() === '') {
      showToast('error', 'Enter ingredient name and available quantity.');
      return;
    }
    setSaving(true);
    try {
      await restaurantApi.createIngredient({
        name: name.trim(),
        unit: unit.trim() || 'kg',
        available_quantity: Math.max(0, Number(qty)),
        minimum_stock_level: Math.max(0, Number(minLevel) || 0),
      });
      showToast('success', `Added ingredient "${name.trim()}".`);
      setName('');
      setQty('');
      await loadIngredients();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMovementSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!movementTarget) return;
    const amt = Number(movementQty);
    if (!movementQty || Number.isNaN(amt) || amt <= 0) {
      showToast('error', 'Enter a quantity greater than 0.');
      return;
    }
    try {
      await restaurantApi.recordMovement(movementTarget.ing.id, {
        movement_type: movementTarget.type,
        quantity: amt,
        note: movementNote.trim(),
      });
      showToast(
        'success',
        movementTarget.type === 'received'
          ? `Recorded +${amt} ${movementTarget.ing.unit} received for ${movementTarget.ing.name}.`
          : `Recorded -${amt} ${movementTarget.ing.unit} used for ${movementTarget.ing.name}.`
      );
      setMovementTarget(null);
      setMovementQty('');
      setMovementNote('');
      await loadIngredients();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await restaurantApi.deleteIngredient(id);
      setIngredients((prev) => prev.filter((i) => i.id !== id));
      showToast('success', 'Ingredient deleted.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ingredient Inventory"
        subtitle="Manage kitchen ingredients, minimum stock levels, stock received, daily usage, and live low-stock alerts."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-4 glass-card p-6 h-fit">
          <div className="flex items-center gap-2.5 mb-5">
            <Boxes className="w-5 h-5 text-[#FB923C]" />
            <h2 className="text-base font-bold text-[#F8FAFC]">Add Ingredient</h2>
          </div>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Ingredient Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Basmati Rice"
                className="glass-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Available Qty</label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm bg-slate-900"
                >
                  <option value="kg">kg</option>
                  <option value="litres">litres</option>
                  <option value="pieces">pieces</option>
                  <option value="packets">packets</option>
                  <option value="g">g</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#A5B4CC] mb-1">Minimum Stock Level</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={minLevel}
                onChange={(e) => setMinLevel(e.target.value)}
                className="glass-input w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add Ingredient
            </button>
          </form>

          {movementTarget && (
            <form
              onSubmit={(e) => void handleMovementSubmit(e)}
              className="mt-6 rounded-xl bg-white/6 border border-white/15 p-4 space-y-3"
            >
              <p className="text-xs font-bold text-[#F8FAFC]">
                Record {movementTarget.type === 'received' ? 'Stock Received' : 'Ingredient Usage'}:{' '}
                <span className="text-[#FB923C]">{movementTarget.ing.name}</span>
              </p>
              <input
                type="number"
                min={0.01}
                step="0.1"
                value={movementQty}
                onChange={(e) => setMovementQty(e.target.value)}
                placeholder={`Quantity (${movementTarget.ing.unit})`}
                className="glass-input w-full px-3 py-2 text-sm tabular-nums"
              />
              <input
                value={movementNote}
                onChange={(e) => setMovementNote(e.target.value)}
                placeholder="Note (optional)"
                className="glass-input w-full px-3 py-2 text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="glass-btn-primary flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setMovementTarget(null)}
                  className="px-3 py-2 rounded-lg bg-white/8 text-xs text-[#A5B4CC] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="xl:col-span-8 glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#F8FAFC]">Kitchen Stock ({ingredients.length})</h2>
            <label className="inline-flex items-center gap-2 text-xs text-[#A5B4CC] cursor-pointer">
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
                className="rounded accent-orange-500"
              />
              Low-stock alerts only
            </label>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-sm min-w-[650px]">
              <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3 text-right">Available Qty</th>
                  <th className="px-4 py-3 text-right">Min Level</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Stock Movements</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#A5B4CC]">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading ingredients...
                    </td>
                  </tr>
                ) : ingredients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#A5B4CC]">
                      No ingredients tracked yet. Add kitchen ingredients on the left.
                    </td>
                  </tr>
                ) : (
                  ingredients.map((ing) => (
                    <tr key={ing.id} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-semibold text-[#F8FAFC]">{ing.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#F8FAFC]">
                        {ing.available_quantity} {ing.unit}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#A5B4CC]">
                        {ing.minimum_stock_level} {ing.unit}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          label={ing.stock_status}
                          tone={ing.stock_status === 'In Stock' ? 'emerald' : ing.stock_status === 'Low Stock' ? 'amber' : 'rose'}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMovementTarget({ ing, type: 'received' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                            title="Record stock received"
                          >
                            <ArrowDownCircle className="w-3.5 h-3.5" /> Receive
                          </button>
                          <button
                            type="button"
                            onClick={() => setMovementTarget({ ing, type: 'used' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold cursor-pointer"
                            title="Record ingredient usage"
                          >
                            <ArrowUpCircle className="w-3.5 h-3.5" /> Use
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(ing.id)}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                            aria-label={`Delete ingredient ${ing.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
