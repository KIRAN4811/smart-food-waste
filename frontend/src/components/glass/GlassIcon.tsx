import type { LucideIcon } from 'lucide-react';

interface GlassIconProps {
  icon: LucideIcon;
  size?: number;
  active?: boolean;
  className?: string;
}

/**
 * Transparent outline Lucide icon with zero solid background shape behind it.
 */
export function GlassIcon({ icon: Icon, size = 20, active = false, className = '' }: GlassIconProps) {
  return (
    <Icon
      size={size}
      strokeWidth={1.8}
      className={`glass-icon shrink-0 ${active ? 'glass-icon-active' : ''} ${className}`}
    />
  );
}
