import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { LiquidOrbs } from '../components/LiquidOrbs';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { PORTAL_CONFIGS } from '../config/portalConfig';
import { useAppData } from '../hooks/useAppData';
import { useAuth } from '../hooks/useAuth';
import type { OrganizationType } from '../types';
import { clearDemoPortal } from '../utils/demoSession';

interface PortalLayoutProps {
  portalType: OrganizationType;
  isLiveWorkspace: boolean;
  children: ReactNode;
}

export function PortalLayout({ portalType, isLiveWorkspace, children }: PortalLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { inventory, loading, error, refreshAll } = useAppData();

  const portal = PORTAL_CONFIGS[portalType];

  const handlePortalLogout = () => {
    clearDemoPortal(portalType);
    if (isLiveWorkspace && user) {
      void logout().finally(() => navigate(`/${portalType}/login`));
    } else {
      navigate(`/${portalType}/login`);
    }
  };

  const liveAlerts = isLiveWorkspace
    ? inventory
        .filter((item) => ['Low Stock', 'Out of Stock', 'Expired'].includes(item.stock_status))
        .map((item) => ({
          id: `inv-${item.id}`,
          title: `${item.item_name} — ${item.stock_status}`,
          detail: `${item.quantity} ${item.unit} • Exp: ${item.expiry_date}`,
        }))
    : [
        {
          id: 'demo-alert-1',
          title: `Demo Alert: ${portal.shortLabel} notification`,
          detail: 'Sample alert displayed in preview mode.',
        },
      ];

  return (
    <div data-portal={portalType} className="liquid-canvas liquid-scope flex">
      <LiquidOrbs />

      {/* Desktop Collapsible Floating Glass Sidebar */}
      <aside
        className={`relative z-20 hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-all duration-200 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        <Sidebar
          portal={portal}
          isLiveWorkspace={isLiveWorkspace}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((p) => !p)}
          onPortalLogout={handlePortalLogout}
        />
      </aside>

      {/* Mobile Glass Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">
            <Sidebar
              portal={portal}
              isLiveWorkspace={isLiveWorkspace}
              onPortalLogout={handlePortalLogout}
              onCloseMobile={() => setSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <Navbar
          portal={portal}
          isLiveWorkspace={isLiveWorkspace}
          onMenuToggle={() => setSidebarOpen(true)}
          onPortalLogout={handlePortalLogout}
          alerts={liveAlerts}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto page-enter">
          {isLiveWorkspace && error && (
            <div
              role="alert"
              className="mb-5 rounded-2xl bg-rose-500/15 border border-rose-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-sm text-rose-100">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshAll()}
                className="glass-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Retry Connection
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
