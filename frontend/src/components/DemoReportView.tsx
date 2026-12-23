import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from './PageHeader';
import { StatCard } from './StatCard';
import { BarChart3, CheckCircle2, Trash2 } from 'lucide-react';

interface DemoReportViewProps {
  portalName: string;
  accentHex: string;
  tone: 'emerald' | 'blue' | 'orange' | 'purple';
}

const DEMO_SERIES = [
  { period: 'Week 1', prepared: 520, used: 478, waste: 42 },
  { period: 'Week 2', prepared: 540, used: 505, waste: 35 },
  { period: 'Week 3', prepared: 510, used: 484, waste: 26 },
  { period: 'Week 4', prepared: 530, used: 509, waste: 21 },
];

export function DemoReportView({ portalName, accentHex, tone }: DemoReportViewProps) {
  const handleDownload = () => {
    const csv = ['Period,Prepared,Used/Sold,Waste', ...DEMO_SERIES.map((r) => `${r.period},${r.prepared},${r.used},${r.waste}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${portalName.toLowerCase().replace(/\s+/g, '-')}-demo-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${portalName} Reports & Analytics`}
        subtitle="Sample weekly performance and waste trend report (clearly labelled demo data)."
        action={
          <button
            type="button"
            onClick={handleDownload}
            style={{ backgroundColor: accentHex }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Demo CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Prepared / Stocked" value="2,100" subtitle="4-week demo total" icon={BarChart3} tone={tone} />
        <StatCard title="Total Consumed / Sold" value="1,976" subtitle="94.1% utilization" icon={CheckCircle2} tone="emerald" />
        <StatCard title="Total Waste" value="124" subtitle="Reduced 50% W1→W4" icon={Trash2} tone="rose" />
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#1E293B] mb-4">Weekly Summary Chart (Demo)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={DEMO_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="prepared" name="Prepared / Stocked" fill="#1E293B" radius={[6, 6, 0, 0]} />
              <Bar dataKey="used" name="Used / Sold" fill={accentHex} radius={[6, 6, 0, 0]} />
              <Bar dataKey="waste" name="Waste" fill="#E11D48" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
