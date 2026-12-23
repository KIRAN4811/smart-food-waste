import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, CalendarDays, CalendarRange, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { WasteRecord } from '../types';

const COMMON_REASONS = [
  'Over preparation',
  'Lower lunch turnout',
  'Batter surplus',
  'Short shelf life',
  'Quality drop after peak hours',
  'Late dinner cancellation',
  'Event attendance lower than expected',
];

interface WasteFormState {
  food_id: string;
  date: string;
  leftover_quantity: string;
  waste_quantity: string;
  waste_reason: string;
}

export function WastePage() {
  const { foods, wasteRecords, wasteSummary, loading, addWaste, updateWaste, deleteWaste } = useAppData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WasteRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WasteRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<WasteFormState>({
    food_id: '',
    date: new Date().toISOString().slice(0, 10),
    leftover_quantity: '0',
    waste_quantity: '',
    waste_reason: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof WasteFormState, string>>>({});

  const summary = wasteSummary ?? {
    total_waste: 0,
    total_leftover: 0,
    daily_waste: 0,
    weekly_waste: 0,
    monthly_waste: 0,
    most_wasted_items: [],
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wasteRecords.filter(
      (w) =>
        !q ||
        (w.food_name ?? '').toLowerCase().includes(q) ||
        w.waste_reason.toLowerCase().includes(q)
    );
  }, [wasteRecords, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      food_id: foods[0] ? String(foods[0].id) : '',
      date: new Date().toISOString().slice(0, 10),
      leftover_quantity: '0',
      waste_quantity: '',
      waste_reason: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (rec: WasteRecord) => {
    setEditing(rec);
    setForm({
      food_id: String(rec.food_id),
      date: rec.date,
      leftover_quantity: String(rec.leftover_quantity),
      waste_quantity: String(rec.waste_quantity),
      waste_reason: rec.waste_reason,
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof WasteFormState, string>> = {};
    if (!form.food_id) next.food_id = 'Select a food item.';
    if (!form.date) next.date = 'Date is required.';
    const leftover = Number(form.leftover_quantity);
    if (form.leftover_quantity === '' || Number.isNaN(leftover) || leftover < 0) {
      next.leftover_quantity = 'Enter a non-negative quantity.';
    }
    const waste = Number(form.waste_quantity);
    if (form.waste_quantity === '' || Number.isNaN(waste) || waste < 0) {
      next.waste_quantity = 'Enter a non-negative quantity.';
    }
    if (!form.waste_reason.trim()) next.waste_reason = 'Enter a reason for the waste.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      food_id: Number(form.food_id),
      date: form.date,
      leftover_quantity: Number(form.leftover_quantity),
      waste_quantity: Number(form.waste_quantity),
      waste_reason: form.waste_reason.trim(),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateWaste(editing.id, payload);
        showToast('success', 'Waste record updated in database.');
      } else {
        await addWaste(payload);
        showToast('success', 'Waste record saved to database.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: WasteRecord) => {
    try {
      await deleteWaste(target.id);
      showToast('success', 'Waste record deleted.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const maxWasted = summary.most_wasted_items[0]?.total_waste || 1;

  return (
    <div>
      <PageHeader
        title="Food Waste Management"
        subtitle="Track leftover and discarded food items with live summaries from SQLite."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Record Waste
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Waste" value={`${summary.total_waste} plates`} icon={Trash2} tone="rose" />
        <StatCard title="Daily Waste (Today)" value={`${summary.daily_waste} plates`} icon={Calendar} tone="amber" />
        <StatCard title="Weekly Waste (7d)" value={`${summary.weekly_waste} plates`} icon={CalendarDays} tone="navy" />
        <StatCard title="Monthly Waste" value={`${summary.monthly_waste} plates`} icon={CalendarRange} tone="rose" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="xl:col-span-2 space-y-4">
          <search className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
            <div className="relative">
              <label htmlFor="waste-search" className="sr-only">
                Search waste records
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="waste-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by food item or waste reason..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </search>

          <TableCard label="Food waste history">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Food Item</th>
                  <th className="px-5 py-3.5">Leftover</th>
                  <th className="px-5 py-3.5">Discarded</th>
                  <th className="px-5 py-3.5">Reason</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && wasteRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                      Loading waste records...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                      No waste records found yet. Click &ldquo;Record Waste&rdquo; to log one.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums">{rec.date}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {rec.food_name ?? `Food #${rec.food_id}`}
                      </td>
                      <td className="px-5 py-3.5 text-amber-700 font-medium tabular-nums">
                        {rec.leftover_quantity}
                      </td>
                      <td className="px-5 py-3.5 text-rose-700 font-semibold tabular-nums">
                        {rec.waste_quantity}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{rec.waste_reason}</td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(rec)}
                          aria-label={`Edit waste record for ${rec.food_name ?? rec.food_id}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rec)}
                          aria-label={`Delete waste record for ${rec.food_name ?? rec.food_id}`}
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
        </div>

        <aside className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs h-fit">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Most Wasted Food Items</h2>
          <p className="text-xs text-slate-500 mb-4">From /api/waste/summary</p>
          {summary.most_wasted_items.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No waste recorded yet.</p>
          ) : (
            <ul className="space-y-3.5">
              {summary.most_wasted_items.slice(0, 5).map((item) => (
                <li key={item.food_id}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-slate-800">{item.food_name}</span>
                    <span className="font-semibold text-rose-700 tabular-nums">{item.total_waste} plates</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all"
                      style={{ width: `${Math.round((item.total_waste / maxWasted) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Waste Record' : 'Record Food Waste'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="waste-food" className="block text-sm font-medium text-slate-700 mb-1">
                Food Item <span className="text-rose-500">*</span>
              </label>
              <select
                id="waste-food"
                autoFocus
                value={form.food_id}
                onChange={(e) => setForm((prev) => ({ ...prev, food_id: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {foods.map((food) => (
                  <option key={food.id} value={food.id}>
                    {food.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="waste-date" className="block text-sm font-medium text-slate-700 mb-1">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="waste-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="waste-leftover" className="block text-sm font-medium text-slate-700 mb-1">
                Leftover Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="waste-leftover"
                type="number"
                min="0"
                step="0.5"
                value={form.leftover_quantity}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, leftover_quantity: e.target.value }));
                  setErrors((prev) => ({ ...prev, leftover_quantity: undefined }));
                }}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.leftover_quantity && (
                <p className="mt-1 text-xs text-rose-600">{errors.leftover_quantity}</p>
              )}
            </div>
            <div>
              <label htmlFor="waste-qty" className="block text-sm font-medium text-slate-700 mb-1">
                Discarded Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="waste-qty"
                type="number"
                min="0"
                step="0.5"
                value={form.waste_quantity}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, waste_quantity: e.target.value }));
                  setErrors((prev) => ({ ...prev, waste_quantity: undefined }));
                }}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.waste_quantity && (
                <p className="mt-1 text-xs text-rose-600">{errors.waste_quantity}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="waste-reason" className="block text-sm font-medium text-slate-700 mb-1">
              Reason for Waste <span className="text-rose-500">*</span>
            </label>
            <input
              id="waste-reason"
              type="text"
              list="waste-reason-suggestions"
              value={form.waste_reason}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, waste_reason: e.target.value }));
                setErrors((prev) => ({ ...prev, waste_reason: undefined }));
              }}
              placeholder="e.g., Over preparation"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
            <datalist id="waste-reason-suggestions">
              {COMMON_REASONS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            {errors.waste_reason && (
              <p className="mt-1 text-xs text-rose-600">{errors.waste_reason}</p>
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
              {editing ? 'Save Changes' : 'Log Waste'}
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
        title="Delete Waste Record?"
        message={`Remove waste log for ${deleteTarget?.food_name ?? ''} on ${deleteTarget?.date}?`}
      />
    </div>
  );
}
