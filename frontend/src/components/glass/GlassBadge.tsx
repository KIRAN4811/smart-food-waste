import type { ReactNode } from 'react';

interface GlassBadgeProps {
  children: ReactNode;
  className?: string;
}

export function GlassBadge({ children, className = '' }: GlassBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${className}`}
      style={{
        backgroundColor: 'var(--portal-soft, rgba(16, 185, 129, 0.12))',
        borderColor: 'var(--portal-border, rgba(16, 185, 129, 0.35))',
        color: 'var(--portal-secondary, #34D399)',
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: 'var(--portal-primary, #10B981)' }}
      />
      {children}
    </span>
  );
}
