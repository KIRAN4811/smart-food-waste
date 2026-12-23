import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { PortalConfig } from '../config/portalConfig';

interface PortalCardProps {
  portal: PortalConfig;
  isSignedIn?: boolean;
  onEnter: () => void;
}

const PORTAL_GLOW: Record<string, { primary: string; secondary: string; glow: string; soft: string; border: string }> = {
  canteen: {
    primary: '#10B981',
    secondary: '#34D399',
    glow: 'rgba(16, 185, 129, 0.35)',
    soft: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(52, 211, 153, 0.35)',
  },
  hostel: {
    primary: '#3B82F6',
    secondary: '#60A5FA',
    glow: 'rgba(59, 130, 246, 0.35)',
    soft: 'rgba(59, 130, 246, 0.14)',
    border: 'rgba(96, 165, 250, 0.35)',
  },
  restaurant: {
    primary: '#F97316',
    secondary: '#FB923C',
    glow: 'rgba(249, 115, 22, 0.35)',
    soft: 'rgba(249, 115, 22, 0.14)',
    border: 'rgba(251, 146, 60, 0.35)',
  },
  retailer: {
    primary: '#A855F7',
    secondary: '#C084FC',
    glow: 'rgba(168, 85, 247, 0.35)',
    soft: 'rgba(168, 85, 247, 0.14)',
    border: 'rgba(192, 132, 252, 0.35)',
  },
};

export function PortalCard({ portal, isSignedIn = false, onEnter }: PortalCardProps) {
  const Icon = portal.icon;
  const accent = PORTAL_GLOW[portal.id] ?? PORTAL_GLOW.canteen;

  return (
    <article
      style={
        {
          '--portal-primary': accent.primary,
          '--portal-secondary': accent.secondary,
          '--portal-glow': accent.glow,
          '--portal-border': accent.border,
        } as React.CSSProperties
      }
      className="group glass-card glass-card-hover relative overflow-hidden flex flex-col h-full p-6"
    >
      {/* Subtle internal liquid gradient sheen */}
      <div
        aria-hidden="true"
        className="absolute -top-16 -right-16 w-40 h-40 rounded-full opacity-35 blur-2xl transition-opacity duration-300 group-hover:opacity-60 pointer-events-none"
        style={{ background: accent.primary }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3 mb-5">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-white"
          style={{
            background: `linear-gradient(135deg, ${accent.primary}, ${accent.secondary})`,
            boxShadow: `0 8px 24px ${accent.glow}`,
          }}
        >
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
          style={{
            backgroundColor: isSignedIn ? accent.soft : 'rgba(255,255,255,0.06)',
            color: isSignedIn ? accent.secondary : '#A5B4CC',
            borderColor: isSignedIn ? accent.border : 'rgba(255,255,255,0.12)',
          }}
        >
          {isSignedIn ? 'Active Session' : 'Liquid Portal'}
        </span>
      </div>

      <h2 className="relative z-10 text-xl font-bold text-[#F8FAFC]">{portal.name}</h2>
      <p className="relative z-10 text-sm text-[#A5B4CC] mt-2 leading-relaxed">
        {portal.description}
      </p>

      <ul className="relative z-10 mt-5 mb-6 space-y-2.5 flex-1">
        {portal.features.slice(0, 4).map((feature) => (
          <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-200">
            <CheckCircle2
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: accent.secondary }}
              aria-hidden="true"
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onEnter}
        className="relative z-10 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-[#06101F] cursor-pointer transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5"
        style={{
          background: `linear-gradient(135deg, ${accent.primary}, ${accent.secondary})`,
          boxShadow: `0 8px 24px ${accent.glow}`,
        }}
      >
        <span>{portal.enterLabel}</span>
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
      </button>
    </article>
  );
}
