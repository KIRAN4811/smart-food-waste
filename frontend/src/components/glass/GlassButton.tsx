import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'glass' | 'primary';
  loading?: boolean;
}

export function GlassButton({
  children,
  variant = 'glass',
  loading = false,
  disabled,
  className = '',
  ...rest
}: GlassButtonProps) {
  const base =
    variant === 'primary'
      ? 'glass-btn-primary'
      : 'glass-btn';

  return (
    <button
      disabled={disabled || loading}
      className={`${base} inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
