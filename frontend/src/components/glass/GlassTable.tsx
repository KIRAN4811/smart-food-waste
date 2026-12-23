import type { ReactNode } from 'react';

interface GlassTableProps {
  children: ReactNode;
  className?: string;
}

export function GlassTable({ children, className = '' }: GlassTableProps) {
  return (
    <div className={`glass-surface overflow-x-auto ${className}`}>
      <table className="w-full text-left text-sm border-collapse">{children}</table>
    </div>
  );
}
