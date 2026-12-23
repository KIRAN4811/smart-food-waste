import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { Badge } from './Badge';
import { useToast } from '../hooks/useToast';

export interface DemoColumn {
  key: string;
  label: string;
  isBadge?: boolean;
}

export interface DemoCrudItem {
  id: string;
  [key: string]: string | number;
}

interface DemoCrudModuleProps {
  title: string;
  subtitle: string;
  accentHex: string;
  columns: DemoColumn[];
  initialRows: DemoCrudItem[];
  addFields: Array<{ key: string; label: string; type?: 'text' | 'number' | 'date'; placeholder?: string }>;
  emptyLabel?: string;
}

export function DemoCrudModule({
  title,
  subtitle,
  accentHex,
  columns,
  initialRows,
  addFields,
  emptyLabel = 'No records match your search.',
}: DemoCrudModuleProps) {
  const { showToast } = useToast();
  const [rows, setRows] = useState<DemoCrudItem[]>(initialRows);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(addFields.map((f) => [f.key, '']))
  );

  const filtered = rows.filter((row) =>
    columns.some((col) => String(row[col.key] ?? '').toLowerCase().includes(query.toLowerCase()))
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const firstKey = addFields[0]?.key;
    if (firstKey && !formValues[firstKey]?.trim()) {
      showToast('error', 'Please fill out the required fields.');
      return;
    }
    const next: DemoCrudItem = { id: `demo-${Date.now()}` };
    for (const field of addFields) {
      next[field.key] = field.type === 'number' ? Number(formValues[field.key] || 0) : formValues[field.key] || '-';
    }
    setRows((prev) => [next, ...prev]);
    setFormValues(Object.fromEntries(addFields.map((f) => [f.key, ''])));
    setShowForm(false);
    showToast('success', 'Demo record added locally (preview mode).');
  };

  const handleDelete = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    showToast('info', 'Demo record removed.');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            style={{ backgroundColor: accentHex }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Cancel' : 'Add Demo Record'}
          </button>
        }
      />

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {addFields.map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {field.label}
                </label>
                <input
                  type={field.type ?? 'text'}
                  value={formValues[field.key] ?? ''}
                  onChange={(e) =>
                    setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={field.placeholder ?? field.label}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#1E293B] focus:outline-none focus:border-slate-500"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              style={{ backgroundColor: accentHex }}
              className="px-4 py-2 rounded-lg text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer"
            >
              Save Record
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search records..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#1E293B] focus:outline-none focus:border-slate-500"
            />
          </div>
          <span className="text-xs font-medium text-[#64748B]">{filtered.length} records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-[#64748B]">
                    {emptyLabel}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    {columns.map((col) => {
                      const val = row[col.key] ?? '-';
                      return (
                        <td key={col.key} className="px-4 py-3 text-[#1E293B] whitespace-nowrap">
                          {col.isBadge ? (
                            <Badge
                              label={String(val)}
                              tone={
                                /low|pending|scheduled|markdown|monitor/i.test(String(val))
                                  ? 'amber'
                                  : /expired|out|remove|high/i.test(String(val))
                                    ? 'rose'
                                    : 'emerald'
                              }
                            />
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(row.id)}
                        aria-label="Delete demo record"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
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
      </div>
    </div>
  );
}
