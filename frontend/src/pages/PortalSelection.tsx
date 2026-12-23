import { useNavigate } from 'react-router-dom';
import { Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { LiquidOrbs } from '../components/LiquidOrbs';
import { PortalCard } from '../components/PortalCard';
import { PORTAL_LIST } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';

export function PortalSelection() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSelectPortal = (portalId: string) => {
    if (user && user.organization_type === portalId) {
      navigate(`/${portalId}/dashboard`);
      return;
    }
    navigate(`/${portalId}/login`);
  };

  return (
    <div data-portal="hub" className="liquid-canvas flex flex-col">
      <LiquidOrbs />

      {/* Glass Top Header */}
      <header className="glass-header sticky top-0 z-20 px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#06101F] shrink-0"
            style={{
              background: 'linear-gradient(135deg, #10B981, #34D399)',
              boxShadow: '0 0 20px rgba(16,185,129,0.4)',
            }}
          >
            <Leaf className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#F8FAFC] leading-tight">SmartFood AI</p>
            <p className="text-[11px] font-medium text-[#34D399] leading-tight">
              Intelligent Food Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#A5B4CC] glass-card px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
          <span className="hidden sm:inline font-medium">
            {user ? `Signed in: ${user.email}` : 'Supabase & FastAPI Ready'}
          </span>
        </div>
      </header>

      {/* Hero + 4 Glass Portal Cards */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 page-enter">
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-emerald-400/30 bg-emerald-500/12 text-[#34D399] mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            Next-Gen Liquid Glass Workspace
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#F8FAFC]">
            Welcome to{' '}
            <span className="bg-gradient-to-r from-[#34D399] via-[#60A5FA] to-[#C084FC] bg-clip-text text-transparent">
              SmartFood AI
            </span>
          </h1>
          <p className="mt-4 text-lg font-semibold text-slate-200">
            Intelligent Food Management. Powered by AI.
          </p>
          <p className="mt-2.5 text-sm sm:text-base text-[#A5B4CC] leading-relaxed">
            Predict demand, optimize inventory and reduce food waste with intelligent insights.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {PORTAL_LIST.map((portal) => (
            <PortalCard
              key={portal.id}
              portal={portal}
              isSignedIn={user?.organization_type === portal.id}
              onEnter={() => handleSelectPortal(portal.id)}
            />
          ))}
        </div>

        <div className="mt-12 glass-card px-6 py-4 max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <p className="text-sm font-bold text-[#F8FAFC]">
              Four isolated portals. One intelligent platform.
            </p>
            <p className="text-xs text-[#A5B4CC] mt-0.5">
              Each workspace features its own login theme, database scope, analytics dashboard, and
              Groq-ready AI Assistant.
            </p>
          </div>
          <span className="shrink-0 px-3 py-1.5 rounded-xl bg-white/8 border border-white/15 text-xs font-semibold text-[#F8FAFC]">
            4 AI Portals
          </span>
        </div>
      </main>
    </div>
  );
}
