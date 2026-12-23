import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, statusTone } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { TableCard } from '../components/TableCard';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getApiErrorMessage } from '../services/api';
import type { InventoryItem, StockStatus } from '../types';

const UNITS = ['kg', 'g', 'liters', 'ml', 'packets', 'units'];
const STATUS_OPTIONS: StockStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expired'];

interface InventoryFormState {
  item_name: string;
  quantity: string;
  unit: string;
  purchase_date: string;
  expiry_date: string;
  stock_status: '' | StockStatus;
  supplier_name: string;
  damaged_quantity: string;
}

export function InventoryPage() {
  const { inventory, loading, addInventory, updateInventory, deleteInventory } = useAppData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<InventoryFormState>({
    item_name: '',
    quantity: '',
    unit: 'kg',
    purchase_date: new Date().toISOString().slice(0, 10),
    expiry_date: '',
    stock_status: '',
    supplier_name: '',
    damaged_quantity: '0',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof InventoryFormState, string>>>({});

  const alertItems = useMemo(
    () =>
      inventory.filter((item) =>
        ['Low Stock', 'Out of Stock', 'Expired'].includes(item.stock_status)
      ),
    [inventory]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (statusFilter && item.stock_status !== statusFilter) return false;
      if (q && !item.item_name.toLowerCase().includes(q) && !item.unit.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [inventory, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      item_name: '',
      quantity: '',
      unit: 'kg',
      purchase_date: new Date().toISOString().slice(0, 10),
      expiry_date: '',
      stock_status: '',
      supplier_name: '',
      damaged_quantity: '0',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setForm({
      item_name: item.item_name,
      quantity: String(item.quantity),
      unit: item.unit,
      purchase_date: item.purchase_date,
      expiry_date: item.expiry_date,
      stock_status: item.stock_status,
      supplier_name: item.supplier_name ?? '',
      damaged_quantity: String(item.damaged_quantity ?? 0),
    });
    setErrors({});
    setModalOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof InventoryFormState, string>> = {};
    if (!form.item_name.trim()) next.item_name = 'Item name is required.';
    const qty = Number(form.quantity);
    if (form.quantity === '' || Number.isNaN(qty) || qty < 0) {
      next.quantity = 'Enter a non-negative quantity.';
    }
    if (!form.purchase_date) next.purchase_date = 'Purchase date is required.';
    if (!form.expiry_date) next.expiry_date = 'Expiry date is required.';
    else if (form.purchase_date && form.expiry_date < form.purchase_date) {
      next.expiry_date = 'Expiry date cannot be earlier than purchase date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      item_name: form.item_name.trim(),
      quantity: Number(form.quantity),
      unit: form.unit,
      purchase_date: form.purchase_date,
      expiry_date: form.expiry_date,
      stock_status: form.stock_status || undefined,
      supplier_name: form.supplier_name.trim() || null,
      damaged_quantity: Number(form.damaged_quantity || 0),
    };
    setSaving(true);
    try {
      if (editing) {
        await updateInventory(editing.id, payload);
        showToast('success', `Updated "${payload.item_name}" in database.`);
      } else {
        await addInventory(payload);
        showToast('success', `Added "${payload.item_name}" to inventory.`);
      }
      setModalOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: InventoryItem) => {
    try {
      await deleteInventory(target.id);
      showToast('success', `Deleted "${target.item_name}".`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Inventory Management"
        subtitle="Track available raw ingredients, expiry dates, and low-stock alerts in SQLite."
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Stock Item
          </button>
        }
      />

      {alertItems.length > 0 && (
        <div
          role="alert"
          className="mb-5 rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {alertItems.length} inventory item{alertItems.length === 1 ? '' : 's'} require attention
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {alertItems.map((i) => `${i.item_name} (${i.stock_status})`).join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'Low Stock' ? '' : 'Low Stock')}
            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-medium text-amber-900 hover:bg-amber-100 transition cursor-pointer shrink-0"
          >
            {statusFilter === 'Low Stock' ? 'Show All' : 'View Low Stock'}
          </button>
        </div>
      )}

      <search className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <label htmlFor="inv-search" className="sr-only">
              Search inventory
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="inv-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by item name or unit..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <select
            aria-label="Filter by stock status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sm:w-48 px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </search>

      <TableCard label="Inventory stock list">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">Item ID</th>
              <th className="px-5 py-3.5">Item Name</th>
              <th className="px-5 py-3.5">Available Stock</th>
              <th className="px-5 py-3.5">Purchase Date</th>
              <th className="px-5 py-3.5">Expiry Date</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading && inventory.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-emerald-600" />
                  Loading inventory items...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                  No inventory records found yet. Click &ldquo;Add Stock Item&rdquo; to begin.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-5 py-3.5 text-slate-500 tabular-nums">#{item.id}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{item.item_name}</td>
                  <td className="px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">{item.purchase_date}</td>
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">{item.expiry_date}</td>
                  <td className="px-5 py-3.5">
                    <Badge label={item.stock_status} tone={statusTone(item.stock_status)} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.item_name}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.item_name}`}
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
        title={editing ? `Update Stock: ${editing.item_name}` : 'Add Inventory Item'}
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="inv-name" className="block text-sm font-medium text-slate-700 mb-1">
              Item Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="inv-name"
              type="text"
              autoFocus
              value={form.item_name}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, item_name: e.target.value }));
                setErrors((prev) => ({ ...prev, item_name: undefined }));
              }}
              placeholder="e.g., Basmati Rice"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
            {errors.item_name && <p className="mt-1 text-xs text-rose-600">{errors.item_name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-qty" className="block text-sm font-medium text-slate-700 mb-1">
                Available Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-qty"
                type="number"
                min="0"
                step="0.5"
                value={form.quantity}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, quantity: e.target.value }));
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.quantity && <p className="mt-1 text-xs text-rose-600">{errors.quantity}</p>}
            </div>
            <div>
              <label htmlFor="inv-unit" className="block text-sm font-medium text-slate-700 mb-1">
                Unit
              </label>
              <select
                id="inv-unit"
                value={form.unit}
                onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-purchase" className="block text-sm font-medium text-slate-700 mb-1">
                Purchase Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-purchase"
                type="date"
                value={form.purchase_date}
                onChange={(e) => setForm((prev) => ({ ...prev, purchase_date: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.purchase_date && (
                <p className="mt-1 text-xs text-rose-600">{errors.purchase_date}</p>
              )}
            </div>
            <div>
              <label htmlFor="inv-expiry" className="block text-sm font-medium text-slate-700 mb-1">
                Expiry Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="inv-expiry"
                type="date"
                value={form.expiry_date}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, expiry_date: e.target.value }));
                  setErrors((prev) => ({ ...prev, expiry_date: undefined }));
                }}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              {errors.expiry_date && (
                <p className="mt-1 text-xs text-rose-600">{errors.expiry_date}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="inv-status" className="block text-sm font-medium text-slate-700 mb-1">
              Stock Status (auto-detected if left blank)
            </label>
            <select
              id="inv-status"
              value={form.stock_status}
              onChange={(e) => setForm((prev) => ({ ...prev, stock_status: e.target.value as '' | StockStatus }))}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value="">Auto-detect from quantity &amp; expiry</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-supplier" className="block text-sm font-medium text-slate-700 mb-1">
                Supplier Name (optional)
              </label>
              <input
                id="inv-supplier"
                type="text"
                value={form.supplier_name}
                onChange={(e) => setForm((prev) => ({ ...prev, supplier_name: e.target.value }))}
                placeholder="e.g., Fresh Farms Supply"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label htmlFor="inv-damaged" className="block text-sm font-medium text-slate-700 mb-1">
                Damaged / Expired Qty
              </label>
              <input
                id="inv-damaged"
                type="number"
                min="0"
                step="0.5"
                value={form.damaged_quantity}
                onChange={(e) => setForm((prev) => ({ ...prev, damaged_quantity: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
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
              {editing ? 'Save Changes' : 'Add Stock'}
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
        title="Delete Inventory Item?"
        message={`Remove "${deleteTarget?.item_name}" from inventory records?`}
      />
    </div>
  );
}
