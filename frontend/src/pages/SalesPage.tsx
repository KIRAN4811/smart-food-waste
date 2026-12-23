import { useMemo, useState, type FormEvent } from 'react';
import { IndianRupee, Loader2, Pencil, Plus, Search, ShoppingBag, Trash2, Users } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { SalesRecord } from '../types';
import { formatCurrency } from '../utils/format';

interface SalesFormState {
  food_id: string;
  date: string;
  quantity_sold: string;
  customer_count: string;
}

export function SalesPage() {
  const { foods, sales, loading, addSale, updateSale, deleteSale } = useAppData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalesRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SalesRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SalesFormState>({
    food_id: '',
    date: new Date().toISOString().slice(0, 10),
    quantity_sold: '',
    customer_count: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof SalesFormState, string>>>({});

  const selectedFood = foods.find((f) => f.id === Number(form.food_id));
  const previewTotal =
    selectedFood && Number(form.quantity_sold) >= 0
      ? Math.round(Number(form.quantity_sold || 0) * selectedFood.price * 100) / 100
      : 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (dateFilter && s.date !== dateFilter) return false;
      if (q && !(s.food_name ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sales, search, dateFilter]);

  const summary = useMemo(
    () => ({
      plates: filtered.reduce((sum, s) => sum + s.quantity_sold, 0),
      customers: filtered.reduce((sum, s) => sum + s.customer_count, 0),
      revenue: filtered.reduce((sum, s) => sum + s.total_amount, 0),
    }),
    [filtered]
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      food_id: foods[0] ? String(foods[0].id) : '',
      date: new Date().toISOString().slice(0, 10),
      quantity_sold: '',
      customer_count: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (rec: SalesRecord) => {
    setEditing(rec);
    setForm({
      food_id: String(rec.food_id),
      date: rec.date,
      quantity_sold: String(rec.quantity_sold),
      customer_count: String(rec.customer_count),
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof SalesFormState, string>> = {};
    if (!form.food_id) next.food_id = 'Select a food item.';
    if (!form.date) next.date = 'Sales date is required.';
    const qty = Number(form.quantity_sold);
    if (form.quantity_sold === '' || Number.isNaN(qty) || qty < 0) {
      next.quantity_sold = 'Enter a valid non-negative quantity.';
    }
    const cust = Number(form.customer_count);
    if (form.customer_count === '' || Number.isNaN(cust) || cust < 0 || !Number.isInteger(cust)) {
      next.customer_count = 'Enter a whole non-negative customer count.';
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
      quantity_sold: Number(form.quantity_sold),
      customer_count: Number(form.customer_count),
    };
    setSaving(true);
    try {
      if (editing) {
        const updated = await updateSale(editing.id, payload);
        showToast('success', `Sales updated (${formatCurrency(updated.total_amount)}).`);
      } else {
        const created = await addSale(payload);
        showToast('success', `Sales saved (${formatCurrency(created.total_amount)}).`);
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: SalesRecord) => {
    try {
      await deleteSale(target.id);
      showToast('success', 'Sales record deleted.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Sales Management"
        subtitle="Record daily sales in SQLite with server-calculated revenue totals."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Record Sale
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <StatCard title="Plates Sold" value={summary.plates.toLocaleString()} icon={ShoppingBag} tone="emerald" />
        <StatCard title="Customers Served" value={summary.customers.toLocaleString()} icon={Users} tone="sky" />
        <StatCard title="Total Sales Revenue" value={formatCurrency(summary.revenue)} icon={IndianRupee} tone="navy" />
      </div>

      <search className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <label htmlFor="sales-search" className="sr-only">
              Search sales records
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="sales-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by food item..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <input
            type="date"
            aria-label="Filter sales by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="px-3 py-2 text-sm rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </search>

      <TableCard label="Food sales history">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Food Item</th>
              <th className="px-5 py-3.5">Price / Plate</th>
              <th className="px-5 py-3.5">Qty Sold</th>
              <th className="px-5 py-3.5">Customers</th>
              <th className="px-5 py-3.5">Total Amount</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading && sales.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                  Loading sales records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  No sales records found yet. Click &ldquo;Record Sale&rdquo; to add one.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">{rec.date}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {rec.food_name ?? `Food #${rec.food_id}`}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">
                    {formatCurrency(rec.food_price ?? 0)}
                  </td>
                  <td className="px-5 py-3.5 text-slate-900 tabular-nums">{rec.quantity_sold}</td>
                  <td className="px-5 py-3.5 text-slate-700 tabular-nums">{rec.customer_count}</td>
                  <td className="px-5 py-3.5 font-semibold text-emerald-700 tabular-nums">
                    {formatCurrency(rec.total_amount)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      aria-label={`Edit sale for ${rec.food_name ?? rec.food_id}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      aria-label={`Delete sale for ${rec.food_name ?? rec.food_id}`}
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
        title={editing ? 'Edit Sales Record' : 'Record Daily Sale'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="sales-food" className="block text-sm font-medium text-slate-700 mb-1">
              Food Item <span className="text-rose-500">*</span>
            </label>
            <select
              id="sales-food"
              autoFocus
              value={form.food_id}
              onChange={(e) => setForm((prev) => ({ ...prev, food_id: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              {foods.map((food) => (
                <option key={food.id} value={food.id}>
                  {food.name} — {formatCurrency(food.price)} / plate
                </option>
              ))}
            </select>
            {errors.food_id && <p className="mt-1 text-xs text-rose-600">{errors.food_id}</p>}
          </div>

          <div>
            <label htmlFor="sales-date" className="block text-sm font-medium text-slate-700 mb-1">
              Sales Date <span className="text-rose-500">*</span>
            </label>
            <input
              id="sales-date"
              type="date"
              value={form.date}
              onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
            {errors.date && <p className="mt-1 text-xs text-rose-600">{errors.date}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sales-qty" className="block text-sm font-medium text-slate-700 mb-1">
                Quantity Sold <span className="text-rose-500">*</span>
              </label>
              <input
                id="sales-qty"
                type="number"
                min="0"
                step="1"
                value={form.quantity_sold}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, quantity_sold: e.target.value }));
                  setErrors((prev) => ({ ...prev, quantity_sold: undefined }));
                }}
                placeholder="e.g., 120"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.quantity_sold && (
                <p className="mt-1 text-xs text-rose-600">{errors.quantity_sold}</p>
              )}
            </div>

            <div>
              <label htmlFor="sales-cust" className="block text-sm font-medium text-slate-700 mb-1">
                Customer Count <span className="text-rose-500">*</span>
              </label>
              <input
                id="sales-cust"
                type="number"
                min="0"
                step="1"
                value={form.customer_count}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, customer_count: e.target.value }));
                  setErrors((prev) => ({ ...prev, customer_count: undefined }));
                }}
                placeholder="e.g., 95"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.customer_count && (
                <p className="mt-1 text-xs text-rose-600">{errors.customer_count}</p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-medium text-emerald-900">Estimated Total Amount</span>
            <span className="text-lg font-bold text-emerald-700 tabular-nums">
              {formatCurrency(previewTotal)}
            </span>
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
              {editing ? 'Save Changes' : 'Save Sale'}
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
        title="Delete Sales Record?"
        message={`Delete the sales entry for ${deleteTarget?.food_name ?? ''} on ${deleteTarget?.date}?`}
      />
    </div>
  );
}
