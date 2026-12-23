import type { ReactNode, SelectHTMLAttributes } from 'react';

interface GlassSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  children: ReactNode;
}

export function GlassSelect({ label, id, children, className = '', ...rest }: GlassSelectProps) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#A5B4CC] mb-1">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`glass-field w-full px-3.5 py-2 text-sm bg-slate-900/80 ${className}`}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
