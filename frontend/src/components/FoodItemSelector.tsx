import { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  RETAILER_CATEGORIES,
  getCatalogForPortal,
  getMealTypesForPortal,
  type DatasetCatalogItem,
} from '../config/datasetCatalog';
import type { MealType, OrganizationType } from '../types';

interface FoodItemSelectorProps {
  portalType: OrganizationType;
  selectedItemKey?: string;
  onSelect?: (item: DatasetCatalogItem | null) => void;
  multiSelect?: boolean;
  selectedKeys?: string[];
  onChangeSelectedKeys?: (keys: string[]) => void;
  onToggleKey?: (item: DatasetCatalogItem) => void;
}

export function FoodItemSelector({
  portalType,
  selectedItemKey = '',
  onSelect,
  multiSelect = false,
  selectedKeys = [],
  onChangeSelectedKeys,
  onToggleKey,
}: FoodItemSelectorProps) {
  const isRetailer = portalType === 'retailer';
  const catalog = useMemo(() => getCatalogForPortal(portalType), [portalType]);
  const availableMeals = useMemo(() => getMealTypesForPortal(portalType), [portalType]);

  const [dropdownOpen, setDropdownOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [mealFilter, setMealFilter] = useState<'All' | MealType>('All');

  const uniqueSelectedKeys = useMemo(() => {
    const raw = multiSelect ? selectedKeys : selectedItemKey ? [selectedItemKey] : [];
    return Array.from(new Set(raw));
  }, [multiSelect, selectedKeys, selectedItemKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (isRetailer && categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (!isRetailer && mealFilter !== 'All' && !(item.mealTypes ?? []).includes(mealFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.productId?.toLowerCase().includes(q) ?? false) ||
        (item.category?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [catalog, isRetailer, categoryFilter, mealFilter, query]);

  const selectedItems = useMemo(
    () => catalog.filter((it) => uniqueSelectedKeys.includes(it.key)),
    [catalog, uniqueSelectedKeys]
  );

  const toggleItem = (item: DatasetCatalogItem) => {
    if (multiSelect) {
      if (onChangeSelectedKeys) {
        const next = uniqueSelectedKeys.includes(item.key)
          ? uniqueSelectedKeys.filter((k) => k !== item.key)
          : Array.from(new Set([...uniqueSelectedKeys, item.key]));
        onChangeSelectedKeys(next);
      } else if (onToggleKey) {
        onToggleKey(item);
      }
      onSelect?.(item);
      return;
    }
    onSelect?.(selectedItemKey === item.key ? null : item);
  };

  const handleSelectAll = () => {
    if (!multiSelect) return;
    const merged = Array.from(new Set([...uniqueSelectedKeys, ...filtered.map((f) => f.key)]));
    if (onChangeSelectedKeys) {
      onChangeSelectedKeys(merged);
    } else if (onToggleKey) {
      for (const item of filtered) {
        if (!uniqueSelectedKeys.includes(item.key)) onToggleKey(item);
      }
    }
  };

  const handleClearAll = () => {
    if (!multiSelect) {
      onSelect?.(null);
      return;
    }
    if (onChangeSelectedKeys) {
      onChangeSelectedKeys([]);
    } else if (onToggleKey) {
      for (const item of selectedItems) {
        onToggleKey(item);
      }
    }
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((it) => uniqueSelectedKeys.includes(it.key));

  return (
    <div className="space-y-4">
      {/* Multi-Select Dropdown Trigger */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#A5B4CC]">
            {multiSelect
              ? `Select Multiple ${isRetailer ? 'Products' : 'Food Items'}`
              : `Select ${isRetailer ? 'Product' : 'Food Item'}`}
          </label>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--portal-secondary)' }}>
            {uniqueSelectedKeys.length} selected • {catalog.length} in portal
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDropdownOpen((p) => !p)}
          className="glass-input w-full px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:border-white/25 transition"
        >
          <span className="text-sm text-[#F8FAFC] truncate">
            {uniqueSelectedKeys.length === 0
              ? `Select Multiple ${isRetailer ? 'Products' : 'Food Items'}...`
              : `${uniqueSelectedKeys.length} ${isRetailer ? 'product' : 'item'}${uniqueSelectedKeys.length > 1 ? 's' : ''} selected`}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {uniqueSelectedKeys.length > 0 && (
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-bold text-[#06101F]"
                style={{
                  background:
                    'linear-gradient(135deg, var(--portal-primary), var(--portal-secondary))',
                }}
              >
                {uniqueSelectedKeys.length}
              </span>
            )}
            {dropdownOpen ? (
              <ChevronUp className="w-4 h-4 text-[#A5B4CC]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#A5B4CC]" />
            )}
          </div>
        </button>
      </div>

      {/* Expandable Liquid Glass Multi-Select Panel */}
      {dropdownOpen && (
        <div className="rounded-2xl bg-black/25 border border-white/12 p-3.5 space-y-3 page-enter">
          {/* Search + Select All / Clear All Controls */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A5B4CC] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isRetailer
                    ? 'Search products by name, ID, or category...'
                    : 'Search food items by name...'
                }
                className="glass-input w-full pl-9 pr-8 py-2 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A5B4CC] hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {multiSelect && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  disabled={filtered.length === 0 || allFilteredSelected}
                  className="glass-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  <CheckSquare className="w-3.5 h-3.5" style={{ color: 'var(--portal-secondary)' }} />
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={uniqueSelectedKeys.length === 0}
                  className="glass-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 cursor-pointer disabled:opacity-45"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              </div>
            )}
          </div>

          {/* Retailer Category Filter OR Food Meal-Type Filter (no invented metadata) */}
          {isRetailer ? (
            <div className="flex flex-wrap gap-1.5">
              {['All', ...RETAILER_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    categoryFilter === cat
                      ? 'text-[#06101F] border-white/30'
                      : 'bg-white/6 text-[#A5B4CC] border-white/10 hover:text-[#F8FAFC] hover:bg-white/12'
                  }`}
                  style={
                    categoryFilter === cat
                      ? {
                          background:
                            'linear-gradient(135deg, var(--portal-primary), var(--portal-secondary))',
                        }
                      : undefined
                  }
                >
                  {cat}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...availableMeals] as const).map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => setMealFilter(meal)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    mealFilter === meal
                      ? 'text-[#06101F] border-white/30'
                      : 'bg-white/6 text-[#A5B4CC] border-white/10 hover:text-[#F8FAFC] hover:bg-white/12'
                  }`}
                  style={
                    mealFilter === meal
                      ? {
                          background:
                            'linear-gradient(135deg, var(--portal-primary), var(--portal-secondary))',
                        }
                      : undefined
                  }
                >
                  {meal}
                </button>
              ))}
            </div>
          )}

          {/* Checkbox List */}
          <div className="max-h-60 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filtered.length === 0 ? (
              <p className="col-span-full py-6 text-center text-xs text-[#A5B4CC]">
                No items match your search.
              </p>
            ) : (
              filtered.map((item) => {
                const isSelected = uniqueSelectedKeys.includes(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => toggleItem(item)}
                    className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? 'text-[#F8FAFC]'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:border-white/25'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--portal-soft)',
                            borderColor: 'var(--portal-border)',
                            boxShadow: '0 0 14px var(--portal-glow)',
                          }
                        : undefined
                    }
                  >
                    <span className="shrink-0">
                      {isSelected ? (
                        <CheckSquare
                          className="w-4 h-4 rounded"
                          style={{ color: 'var(--portal-secondary)' }}
                        />
                      ) : (
                        <Square className="w-4 h-4 text-[#7D8EA8]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{item.name}</p>
                      {isRetailer ? (
                        <p className="text-[11px] text-[#A5B4CC] truncate">
                          {item.productId} • {item.category} • {item.unit}
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#A5B4CC] truncate">
                          {(item.mealTypes ?? []).join(', ')}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Separate Selected Food Items Section */}
      <div className="rounded-2xl bg-white/5 border border-white/12 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            Selected {isRetailer ? 'Products' : 'Food Items'} ({selectedItems.length})
          </h3>
          {multiSelect && selectedItems.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>

        {selectedItems.length === 0 ? (
          <p className="text-xs text-[#A5B4CC] py-2">
            No items selected yet. Check one or more items from the list above.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {selectedItems.map((it) => (
              <div
                key={it.key}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs"
                style={{
                  backgroundColor: 'var(--portal-soft)',
                  borderColor: 'var(--portal-border)',
                  color: '#F8FAFC',
                }}
              >
                <Check
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--portal-secondary)' }}
                />
                <div className="leading-tight">
                  <p className="font-semibold text-[#F8FAFC]">{it.name}</p>
                  <p className="text-[10px] text-[#A5B4CC]">
                    {isRetailer
                      ? `${it.category} • ${it.unit}`
                      : (it.mealTypes ?? []).join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleItem(it)}
                  aria-label={`Remove ${it.name}`}
                  className="p-0.5 rounded-md text-[#A5B4CC] hover:text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
