import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Database, Loader2, Package, Plus, Power, Search } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, retailerApi, type RetailerProductItem } from '../../services/api';

const CATEGORIES = ['Vegetables', 'Fruits', 'Dairy Products', 'Grains and Staples', 'Other Products'];

export function RetailerProducts({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<RetailerProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [seeding, setSeeding] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [newCat, setNewCat] = useState('Vegetables');
  const [unit, setUnit] = useState('kg');
  const [minLevel, setMinLevel] = useState('10');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await retailerApi.listProducts({
        search: search.trim() || undefined,
        category: category || undefined,
      });
      setProducts(res.products);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, showToast]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await retailerApi.seedProducts();
      showToast('success', `Synced ${res.added_count} new SKUs (${res.total_products} total products in DB).`);
      await loadProducts();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      showToast('error', 'Enter both Product ID and Product Name.');
      return;
    }
    try {
      await retailerApi.createProduct({
        product_code: code.trim(),
        name: name.trim(),
        category: newCat,
        unit: unit.trim() || 'kg',
        minimum_stock_level: Number(minLevel) || 10,
      });
      showToast('success', `Added ${code.trim().toUpperCase()} – ${name.trim()}.`);
      setCode('');
      setName('');
      await loadProducts();
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const handleToggleActive = async (item: RetailerProductItem) => {
    if (!isLiveWorkspace) return;
    try {
      await retailerApi.updateProduct(item.id, { is_active: !item.is_active });
      setProducts((prev) => prev.map((p) => (p.id === item.id ? { ...p, is_active: !p.is_active } : p)));
      showToast('success', `${item.name} marked ${item.is_active ? 'Inactive' : 'Active'}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Management"
        subtitle="All 48 verified Grocery Retailer SKUs (PRD_001–PRD_048) with original IDs, categories, units, and average historical demand."
        action={
          isLiveWorkspace ? (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              Sync 48 Dataset Products
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {isLiveWorkspace && (
          <section className="xl:col-span-4 glass-card p-6 h-fit">
            <div className="flex items-center gap-2 mb-4">
              <Plus className="w-5 h-5 text-[#C084FC]" />
              <h2 className="text-base font-bold text-[#F8FAFC]">Add Product</h2>
            </div>
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Product ID (e.g., PRD_049)"
                className="glass-input w-full px-3 py-2 text-sm"
              />
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Product Name"
                className="glass-input w-full px-3 py-2 text-sm"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="glass-input w-full px-3 py-2 text-sm bg-slate-900"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm bg-slate-900"
                >
                  <option value="kg">kg</option>
                  <option value="litres">litres</option>
                  <option value="pieces">pieces</option>
                  <option value="packets">packets</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={minLevel}
                  onChange={(e) => setMinLevel(e.target.value)}
                  placeholder="Min Stock"
                  className="glass-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <button type="submit" className="glass-btn-primary w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
                Add Product
              </button>
            </form>
          </section>
        )}

        <section className={`${isLiveWorkspace ? 'xl:col-span-8' : 'xl:col-span-12'} glass-card p-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C084FC]" />
              <h2 className="text-base font-bold text-[#F8FAFC]">Retailer Catalog ({products.length} products)</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#A5B4CC] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID or name..."
                  className="glass-input pl-9 pr-3 py-1.5 text-sm w-52"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input px-3 py-1.5 text-sm bg-slate-900"
              >
                <option value="">All Categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead className="bg-black/25 text-[11px] font-semibold uppercase text-[#A5B4CC] border-b border-white/10">
                <tr>
                  <th className="px-3.5 py-3">Product ID</th>
                  <th className="px-3.5 py-3">Product Name</th>
                  <th className="px-3.5 py-3">Category</th>
                  <th className="px-3.5 py-3">Unit</th>
                  <th className="px-3.5 py-3 text-right">Avg. Daily Demand</th>
                  <th className="px-3.5 py-3">Status</th>
                  {isLiveWorkspace && <th className="px-3.5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#A5B4CC]">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#C084FC]" /> Loading products...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#A5B4CC]">
                      No products found. {isLiveWorkspace && 'Click "Sync 48 Dataset Products" to load PRD_001–PRD_048.'}
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.product_code} className="hover:bg-white/5">
                      <td className="px-3.5 py-2.5 font-mono text-xs text-[#C084FC]">{p.product_code}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-[#F8FAFC]">{p.name}</td>
                      <td className="px-3.5 py-2.5 text-[#A5B4CC]">{p.category}</td>
                      <td className="px-3.5 py-2.5 text-[#A5B4CC]">{p.unit}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[#F8FAFC]">
                        {p.avg_historical_demand} {p.unit}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge label={p.is_active ? 'Active' : 'Inactive'} tone={p.is_active ? 'emerald' : 'slate'} />
                      </td>
                      {isLiveWorkspace && (
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(p)}
                            className="p-1.5 rounded-lg bg-white/6 hover:bg-white/14 text-[#A5B4CC] hover:text-white cursor-pointer"
                            title={p.is_active ? 'Deactivate product' : 'Activate product'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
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
