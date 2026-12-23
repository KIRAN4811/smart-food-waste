import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'emerald' | 'blue' | 'orange' | 'purple' | 'navy' | 'amber' | 'rose' | 'sky';
}

const TONE_GLOW: Record<
  NonNullable<StatCardProps['tone']>,
  { primary: string; soft: string; border: string }
> = {
  emerald: { primary: '#34D399', soft: 'rgba(16,185,129,0.16)', border: 'rgba(52,211,153,0.32)' },
  blue: { primary: '#60A5FA', soft: 'rgba(59,130,246,0.16)', border: 'rgba(96,165,250,0.32)' },
  orange: { primary: '#FB923C', soft: 'rgba(249,115,22,0.16)', border: 'rgba(251,146,60,0.32)' },
  purple: { primary: '#C084FC', soft: 'rgba(168,85,247,0.16)', border: 'rgba(192,132,252,0.32)' },
  navy: { primary: '#CBD5E1', soft: 'rgba(255,255,255,0.09)', border: 'rgba(255,255,255,0.18)' },
  amber: { primary: '#FBBF24', soft: 'rgba(245,158,11,0.16)', border: 'rgba(251,191,36,0.32)' },
  rose: { primary: '#FB7185', soft: 'rgba(244,63,94,0.16)', border: 'rgba(251,113,133,0.32)' },
  sky: { primary: '#38BDF8', soft: 'rgba(14,165,233,0.16)', border: 'rgba(56,189,248,0.32)' },
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'emerald' }: StatCardProps) {
  const style = TONE_GLOW[tone];
  return (
    <div className="glass-card glass-card-hover relative overflow-hidden p-5">
      <div
        aria-hidden="true"
        className="absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl opacity-30 pointer-events-none"
        style={{ background: style.primary }}
      />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4CC]">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-[26px] font-bold text-[#F8FAFC] tabular-nums truncate">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-[#A5B4CC]">{subtitle}</p>}
        </div>
        <Icon
          size={22}
          strokeWidth={1.8}
          className="glass-icon shrink-0 mt-0.5"
          style={{ color: style.primary }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
