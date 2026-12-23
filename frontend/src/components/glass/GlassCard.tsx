import type { HTMLAttributes, ReactNode } from 'react';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  strong?: boolean;
  hoverable?: boolean;
}

export function GlassCard({
  children,
  strong = false,
  hoverable = true,
  className = '',
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={`${strong ? 'glass-surface-strong' : 'glass-surface'} ${
        hoverable ? 'hover:-translate-y-0.5' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
