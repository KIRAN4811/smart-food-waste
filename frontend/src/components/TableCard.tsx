import type { ReactNode } from 'react';

interface TableCardProps {
  label: string;
  children: ReactNode;
}

export function TableCard({ label, children }: TableCardProps) {
  return (
    <div className="glass-card overflow-hidden">
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className="table-scroll max-h-[600px]"
      >
        {children}
      </div>
    </div>
  );
}
