import type { InputHTMLAttributes } from 'react';

interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function GlassInput({ label, id, className = '', ...rest }: GlassInputProps) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#A5B4CC] mb-1">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`glass-field w-full px-3.5 py-2 text-sm ${className}`}
        {...rest}
      />
    </div>
  );
}
