import { useMemo, useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, statusTone } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { MealType, PreparationRecord } from '../types';

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

interface PrepFormState {
  food_id: string;
  date: string;
  quantity_prepared: string;
  meal_type: MealType;
}

export function PreparationPage() {
  const { foods, preparations, loading, addPreparation, updatePreparation, deletePreparation } = useAppData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [mealFilter, setMealFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreparationRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PreparationRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<PrepFormState>({
    food_id: '',
    date: new Date().toISOString().slice(0, 10),
    quantity_prepared: '',
    meal_type: 'Breakfast',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof PrepFormState, string>>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return preparations.filter((p) => {
      if (mealFilter && p.meal_type !== mealFilter) return false;
      const foodName = (p.food_name ?? '').toLowerCase();
      if (q && !foodName.includes(q) && !p.meal_type.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [preparations, search, mealFilter]);

  const totalPrepared = filtered.reduce((sum, p) => sum + p.quantity_prepared, 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      food_id: foods[0] ? String(foods[0].id) : '',
      date: new Date().toISOString().slice(0, 10),
      quantity_prepared: '',
      meal_type: 'Breakfast',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (rec: PreparationRecord) => {
    setEditing(rec);
    setForm({
      food_id: String(rec.food_id),
      date: rec.date,
      quantity_prepared: String(rec.quantity_prepared),
      meal_type: rec.meal_type,
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof PrepFormState, string>> = {};
    if (!form.food_id) next.food_id = 'Please select a food item.';
    if (!form.date) next.date = 'Preparation date is required.';
    const qty = Number(form.quantity_prepared);
    if (!form.quantity_prepared || Number.isNaN(qty) || qty <= 0) {
      next.quantity_prepared = 'Quantity prepared must be greater than 0.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      food_id: Number(form.food_id),
      date: form.date,
      quantity_prepared: Number(form.quantity_prepared),
      meal_type: form.meal_type,
    };
    setSaving(true);
    try {
      if (editing) {
        await updatePreparation(editing.id, payload);
        showToast('success', 'Preparation record updated in database.');
      } else {
        await addPreparation(payload);
        showToast('success', 'Preparation record saved to database.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: PreparationRecord) => {
    try {
      await deletePreparation(target.id);
      showToast('success', 'Preparation record deleted.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Food Preparation"
        subtitle="Record daily quantities prepared for each meal slot in SQLite."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Record Preparation
          </button>
        }
      />

      <search className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1 relative">
            <label htmlFor="prep-search" className="sr-only">
              Search preparation records
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="prep-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by food item or meal type..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <select
            aria-label="Filter by meal type"
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="w-full md:w-44 px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Meals</option>
            {MEAL_TYPES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-100 text-xs font-semibold text-emerald-800 whitespace-nowrap">
            Total Shown: {totalPrepared.toLocaleString()} plates
          </div>
        </div>
      </search>

      <TableCard label="Food preparation history">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Food Item</th>
              <th className="px-5 py-3.5">Meal Type</th>
              <th className="px-5 py-3.5">Quantity Prepared</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading && preparations.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                  Loading preparation records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                  No preparation records found yet. Click &ldquo;Record Preparation&rdquo; to add one.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">{rec.date}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {rec.food_name ?? `Food #${rec.food_id}`}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge label={rec.meal_type} tone={statusTone(rec.meal_type)} />
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                    {rec.quantity_prepared} plates
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      aria-label={`Edit preparation for ${rec.food_name ?? rec.food_id}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      aria-label={`Delete preparation for ${rec.food_name ?? rec.food_id}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer ml-1"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Preparation Record' : 'Record Food Preparation'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="prep-food" className="block text-sm font-medium text-slate-700 mb-1">
              Food Item <span className="text-rose-500">*</span>
            </label>
            <select
              id="prep-food"
              autoFocus
              value={form.food_id}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, food_id: e.target.value }));
                setErrors((prev) => ({ ...prev, food_id: undefined }));
              }}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value="">Select food item</option>
              {foods.map((food) => (
                <option key={food.id} value={food.id}>
                  {food.name} ({food.category})
                </option>
              ))}
            </select>
            {errors.food_id && <p className="mt-1 text-xs text-rose-600">{errors.food_id}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prep-date" className="block text-sm font-medium text-slate-700 mb-1">
                Preparation Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="prep-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.date && <p className="mt-1 text-xs text-rose-600">{errors.date}</p>}
            </div>

            <div>
              <label htmlFor="prep-meal" className="block text-sm font-medium text-slate-700 mb-1">
                Meal Type <span className="text-rose-500">*</span>
              </label>
              <select
                id="prep-meal"
                value={form.meal_type}
                onChange={(e) => setForm((prev) => ({ ...prev, meal_type: e.target.value as MealType }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {MEAL_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prep-qty" className="block text-sm font-medium text-slate-700 mb-1">
              Prepared Quantity (plates) <span className="text-rose-500">*</span>
            </label>
            <input
              id="prep-qty"
              type="number"
              min="1"
              step="1"
              value={form.quantity_prepared}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, quantity_prepared: e.target.value }));
                setErrors((prev) => ({ ...prev, quantity_prepared: undefined }));
              }}
              placeholder="e.g., 150"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
            {errors.quantity_prepared && (
              <p className="mt-1 text-xs text-rose-600">{errors.quantity_prepared}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Save Record'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void handleDelete(deleteTarget);
        }}
        title="Delete Preparation Record?"
        message={`Remove the ${deleteTarget?.meal_type} preparation entry for ${deleteTarget?.food_name ?? ''} (${deleteTarget?.date})?`}
      />
    </div>
  );
}
