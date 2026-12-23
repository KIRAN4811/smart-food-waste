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
import type { FoodItem, FoodStatus } from '../types';
import { formatCurrency } from '../utils/format';

const CATEGORIES = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

interface FoodFormState {
  name: string;
  category: string;
  price: string;
  description: string;
  status: FoodStatus;
}

const EMPTY_FORM: FoodFormState = {
  name: '',
  category: 'Breakfast',
  price: '',
  description: '',
  status: 'Available',
};

export function FoodsPage() {
  const { foods, loading, addFood, updateFood, deleteFood } = useAppData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null);
  const [form, setForm] = useState<FoodFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FoodFormState, string>>>({});
  const [saving, setSaving] = useState(false);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (categoryFilter && f.category !== categoryFilter) return false;
      if (statusFilter && f.status !== statusFilter) return false;
      if (q && !f.name.toLowerCase().includes(q) && !f.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [foods, search, categoryFilter, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: FoodItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      price: String(item.price),
      description: item.description,
      status: item.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FoodFormState, string>> = {};
    if (!form.name.trim()) next.name = 'Food name is required.';
    const priceNum = Number(form.price);
    if (form.price === '' || Number.isNaN(priceNum) || priceNum < 0) {
      next.price = 'Enter a valid non-negative price.';
    }
    if (!form.category.trim()) next.category = 'Category is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Math.round(Number(form.price) * 100) / 100,
      description: form.description.trim(),
      status: form.status,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateFood(editing.id, payload);
        showToast('success', `Updated "${payload.name}" in database.`);
      } else {
        await addFood(payload);
        showToast('success', `Added "${payload.name}" to database.`);
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: FoodItem) => {
    try {
      await deleteFood(target.id);
      showToast('success', `Deleted "${target.name}" and its linked records.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Food Management"
        subtitle="Manage canteen menu items stored in SQLite."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Food Item
          </button>
        }
      />

      <search className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <label htmlFor="food-search" className="sr-only">
              Search food items
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="food-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by food name or description..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-500"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by availability status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
      </search>

      <TableCard label="Food items list">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">ID</th>
              <th className="px-5 py-3.5">Food Name</th>
              <th className="px-5 py-3.5">Category</th>
              <th className="px-5 py-3.5">Price / Plate</th>
              <th className="px-5 py-3.5">Description</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading && foods.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                  Loading food items...
                </td>
              </tr>
            ) : filteredFoods.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  No food items match your filters.
                </td>
              </tr>
            ) : (
              filteredFoods.map((food) => (
                <tr key={food.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-5 py-3.5 text-slate-500 tabular-nums">#{food.id}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{food.name}</td>
                  <td className="px-5 py-3.5">
                    <Badge label={food.category} tone={statusTone(food.category)} />
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                    {formatCurrency(food.price)}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 max-w-xs truncate">{food.description || '—'}</td>
                  <td className="px-5 py-3.5">
                    <Badge label={food.status} tone={statusTone(food.status)} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(food)}
                      aria-label={`Edit ${food.name}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(food)}
                      aria-label={`Delete ${food.name}`}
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
        title={editing ? `Edit Food Item: ${editing.name}` : 'Add New Food Item'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="food-name" className="block text-sm font-medium text-slate-700 mb-1">
              Food Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="food-name"
              type="text"
              autoFocus
              value={form.name}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, name: e.target.value }));
                setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g., Masala Dosa"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="food-cat" className="block text-sm font-medium text-slate-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="food-cat"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="food-price" className="block text-sm font-medium text-slate-700 mb-1">
                Price per Plate (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                id="food-price"
                type="number"
                min="0"
                step="0.5"
                value={form.price}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, price: e.target.value }));
                  setErrors((prev) => ({ ...prev, price: undefined }));
                }}
                placeholder="50"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="food-status" className="block text-sm font-medium text-slate-700 mb-1">
              Availability Status
            </label>
            <select
              id="food-status"
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as FoodStatus }))}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>

          <div>
            <label htmlFor="food-desc" className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              id="food-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Short description of the dish..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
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
              {editing ? 'Save Changes' : 'Add Food Item'}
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
        title="Delete Food Item?"
        message={`Deleting "${deleteTarget?.name}" will also remove its linked preparation, sales, waste, and historical records.`}
      />
    </div>
  );
}
