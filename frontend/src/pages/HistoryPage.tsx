import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Badge, statusTone } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { CSVUploadResponse, HistoricalRecord, MealType } from '../types';
import { formatCurrency } from '../utils/format';

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

interface HistoryFormState {
  date: string;
  food_id: string;
  meal_type: MealType;
  quantity_prepared: string;
  quantity_sold: string;
  customer_count: string;
  food_cost: string;
  leftover_quantity: string;
  waste_quantity: string;
}

export function HistoryPage() {
  const {
    foods,
    historyRecords,
    loading,
    addHistory,
    updateHistory,
    deleteHistory,
    uploadHistoryCsv,
  } = useAppData();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [foodFilter, setFoodFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<CSVUploadResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HistoricalRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HistoricalRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<HistoryFormState>({
    date: new Date().toISOString().slice(0, 10),
    food_id: '',
    meal_type: 'Lunch',
    quantity_prepared: '',
    quantity_sold: '',
    customer_count: '0',
    food_cost: '0',
    leftover_quantity: '0',
    waste_quantity: '0',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof HistoryFormState, string>>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return historyRecords.filter((rec) => {
      if (foodFilter && rec.food_id !== Number(foodFilter)) return false;
      if (startDate && rec.date < startDate) return false;
      if (endDate && rec.date > endDate) return false;
      if (
        q &&
        !(rec.food_name ?? '').toLowerCase().includes(q) &&
        !rec.meal_type.toLowerCase().includes(q) &&
        !rec.day_of_week.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [historyRecords, search, foodFilter, startDate, endDate]);

  const handleCsvFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadResult(null);
    try {
      const res = await uploadHistoryCsv(file);
      setUploadResult(res);
      if (res.inserted_count > 0) {
        showToast('success', res.message);
      } else {
        showToast('info', res.message);
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      date: new Date().toISOString().slice(0, 10),
      food_id: foods[0] ? String(foods[0].id) : '',
      meal_type: 'Lunch',
      quantity_prepared: '',
      quantity_sold: '',
      customer_count: '0',
      food_cost: '0',
      leftover_quantity: '0',
      waste_quantity: '0',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (rec: HistoricalRecord) => {
    setEditing(rec);
    setForm({
      date: rec.date,
      food_id: String(rec.food_id),
      meal_type: rec.meal_type,
      quantity_prepared: String(rec.quantity_prepared),
      quantity_sold: String(rec.quantity_sold),
      customer_count: String(rec.customer_count),
      food_cost: String(rec.food_cost),
      leftover_quantity: String(rec.leftover_quantity),
      waste_quantity: String(rec.waste_quantity),
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof HistoryFormState, string>> = {};
    if (!form.date) next.date = 'Date is required.';
    if (!form.food_id) next.food_id = 'Select a food item.';
    if (form.quantity_prepared === '' || Number(form.quantity_prepared) < 0) {
      next.quantity_prepared = 'Enter a non-negative value.';
    }
    if (form.quantity_sold === '' || Number(form.quantity_sold) < 0) {
      next.quantity_sold = 'Enter a non-negative value.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      date: form.date,
      food_id: Number(form.food_id),
      meal_type: form.meal_type,
      quantity_prepared: Number(form.quantity_prepared),
      quantity_sold: Number(form.quantity_sold),
      customer_count: Number(form.customer_count || 0),
      food_cost: Number(form.food_cost || 0),
      leftover_quantity: Number(form.leftover_quantity || 0),
      waste_quantity: Number(form.waste_quantity || 0),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateHistory(editing.id, payload);
        showToast('success', 'Historical record updated in database.');
      } else {
        await addHistory(payload);
        showToast('success', 'Historical record saved to database.');
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: HistoricalRecord) => {
    try {
      await deleteHistory(target.id);
      showToast('success', 'Historical record deleted.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Historical Data"
        subtitle="Manage historical records in SQLite or bulk-import CSV files via FastAPI + Pandas."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Record
          </button>
        }
      />

      {/* Server-side CSV Upload Card */}
      <section className="bg-white rounded-2xl border border-dashed border-emerald-300 p-5 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Upload Historical CSV</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Processed by <code>POST /api/history/upload</code>. Required columns: Date, Food Item (or food_id), Meal Type, Quantity Prepared, Quantity Sold. Optional: Customer Count, Food Cost, Leftover Quantity, Waste Quantity.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvFile(e)}
              className="hidden"
              aria-label="Upload historical CSV file"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium hover:bg-emerald-100 disabled:opacity-60 transition cursor-pointer"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {uploading ? 'Uploading...' : 'Choose CSV File'}
            </button>
          </div>
        </div>

        {uploadResult && (
          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1.5">
            <p className="font-semibold text-slate-800">{uploadResult.message}</p>
            {uploadResult.errors.length > 0 && (
              <ul className="list-disc pl-5 text-rose-700 space-y-0.5 max-h-28 overflow-y-auto">
                {uploadResult.errors.map((err, idx) => (
                  <li key={idx}>
                    Row {err.row}: {err.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <search className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="xl:col-span-2 relative">
            <label htmlFor="hist-search" className="sr-only">
              Search historical records
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="hist-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food, meal type, or day..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <select
            aria-label="Filter by food item"
            value={foodFilter}
            onChange={(e) => setFoodFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Food Items</option>
            {foods.map((food) => (
              <option key={food.id} value={food.id}>
                {food.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
      </search>

      <TableCard label="Historical records table">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Day</th>
              <th className="px-4 py-3.5">Food Item</th>
              <th className="px-4 py-3.5">Meal</th>
              <th className="px-4 py-3.5">Prepared</th>
              <th className="px-4 py-3.5">Sold</th>
              <th className="px-4 py-3.5">Customers</th>
              <th className="px-4 py-3.5">Food Cost</th>
              <th className="px-4 py-3.5">Leftover</th>
              <th className="px-4 py-3.5">Waste</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading && historyRecords.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-5 py-12 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                  Loading historical records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-5 py-12 text-center text-slate-500">
                  No historical records yet. Add one manually or upload a CSV file above.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">{rec.date}</td>
                  <td className="px-4 py-3 text-slate-500">{rec.day_of_week}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {rec.food_name ?? `Food #${rec.food_id}`}
                  </td>
                  <td className="px-4 py-3">
                    <Badge label={rec.meal_type} tone={statusTone(rec.meal_type)} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">{rec.quantity_prepared}</td>
                  <td className="px-4 py-3 tabular-nums text-emerald-700 font-medium">{rec.quantity_sold}</td>
                  <td className="px-4 py-3 tabular-nums">{rec.customer_count}</td>
                  <td className="px-4 py-3 tabular-nums">{formatCurrency(rec.food_cost)}</td>
                  <td className="px-4 py-3 tabular-nums text-amber-700">{rec.leftover_quantity}</td>
                  <td className="px-4 py-3 tabular-nums text-rose-700 font-semibold">{rec.waste_quantity}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      aria-label={`Edit historical record ${rec.id}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      aria-label={`Delete historical record ${rec.id}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer ml-1"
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
        title={editing ? 'Edit Historical Record' : 'Add Historical Record'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="h-date" className="block text-xs font-medium text-slate-700 mb-1">
                Date *
              </label>
              <input
                id="h-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.date && <p className="mt-1 text-xs text-rose-600">{errors.date}</p>}
            </div>
            <div>
              <label htmlFor="h-food" className="block text-xs font-medium text-slate-700 mb-1">
                Food Item *
              </label>
              <select
                id="h-food"
                value={form.food_id}
                onChange={(e) => setForm((prev) => ({ ...prev, food_id: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {foods.map((food) => (
                  <option key={food.id} value={food.id}>
                    {food.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="h-meal" className="block text-xs font-medium text-slate-700 mb-1">
                Meal Type *
              </label>
              <select
                id="h-meal"
                value={form.meal_type}
                onChange={(e) => setForm((prev) => ({ ...prev, meal_type: e.target.value as MealType }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {MEAL_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="h-prep" className="block text-xs font-medium text-slate-700 mb-1">
                Qty Prepared *
              </label>
              <input
                id="h-prep"
                type="number"
                min="0"
                value={form.quantity_prepared}
                onChange={(e) => setForm((prev) => ({ ...prev, quantity_prepared: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.quantity_prepared && (
                <p className="mt-1 text-xs text-rose-600">{errors.quantity_prepared}</p>
              )}
            </div>
            <div>
              <label htmlFor="h-sold" className="block text-xs font-medium text-slate-700 mb-1">
                Qty Sold *
              </label>
              <input
                id="h-sold"
                type="number"
                min="0"
                value={form.quantity_sold}
                onChange={(e) => setForm((prev) => ({ ...prev, quantity_sold: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.quantity_sold && <p className="mt-1 text-xs text-rose-600">{errors.quantity_sold}</p>}
            </div>
            <div>
              <label htmlFor="h-cust" className="block text-xs font-medium text-slate-700 mb-1">
                Customers
              </label>
              <input
                id="h-cust"
                type="number"
                min="0"
                value={form.customer_count}
                onChange={(e) => setForm((prev) => ({ ...prev, customer_count: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label htmlFor="h-cost" className="block text-xs font-medium text-slate-700 mb-1">
                Food Cost (₹)
              </label>
              <input
                id="h-cost"
                type="number"
                min="0"
                value={form.food_cost}
                onChange={(e) => setForm((prev) => ({ ...prev, food_cost: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label htmlFor="h-left" className="block text-xs font-medium text-slate-700 mb-1">
                Leftover Qty
              </label>
              <input
                id="h-left"
                type="number"
                min="0"
                value={form.leftover_quantity}
                onChange={(e) => setForm((prev) => ({ ...prev, leftover_quantity: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label htmlFor="h-waste" className="block text-xs font-medium text-slate-700 mb-1">
                Waste Qty
              </label>
              <input
                id="h-waste"
                type="number"
                min="0"
                value={form.waste_quantity}
                onChange={(e) => setForm((prev) => ({ ...prev, waste_quantity: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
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
              {editing ? 'Save Changes' : 'Add Record'}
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
        title="Delete Historical Record?"
        message={`Delete record for ${deleteTarget?.food_name ?? ''} on ${deleteTarget?.date}?`}
      />
    </div>
  );
}
