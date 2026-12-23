interface BadgeProps {
  label: string;
  tone?: 'emerald' | 'slate' | 'amber' | 'rose' | 'sky';
}

const STYLES: Record<NonNullable<BadgeProps['tone']>, string> = {
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  slate: 'bg-white/10 text-slate-200 border-white/15',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
};

export function Badge({ label, tone = 'slate' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STYLES[tone]}`}
    >
      {label}
    </span>
  );
}

export function statusTone(status: string): NonNullable<BadgeProps['tone']> {
  switch (status) {
    case 'Available':
    case 'In Stock':
      return 'emerald';
    case 'Low Stock':
      return 'amber';
    case 'Unavailable':
    case 'Out of Stock':
    case 'Expired':
      return 'rose';
    case 'Breakfast':
      return 'amber';
    case 'Lunch':
      return 'emerald';
    case 'Snacks':
      return 'sky';
    case 'Dinner':
      return 'slate';
    default:
      return 'slate';
  }
}
