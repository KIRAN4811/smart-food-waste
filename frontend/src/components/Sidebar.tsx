import { Link, NavLink } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import type { PortalConfig } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';

interface SidebarProps {
  portal: PortalConfig;
  isLiveWorkspace: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onPortalLogout: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  portal,
  isLiveWorkspace,
  collapsed = false,
  onToggleCollapse,
  onPortalLogout,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useAuth();
  const Icon = portal.icon;
  const basePath = `/${portal.id}`;

  return (
    <div className="glass-sidebar flex flex-col h-full text-[#F8FAFC]">
      {/* Brand Header */}
      <div className="px-4 h-16 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-[#06101F]"
            style={{
              background: 'linear-gradient(135deg, var(--portal-primary), var(--portal-secondary))',
              boxShadow: '0 0 18px var(--portal-glow)',
            }}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight truncate text-[#F8FAFC]">
                {portal.name}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--portal-secondary)' }}>
                {isLiveWorkspace && user
                  ? user.organization_name || portal.orgOptionLabel
                  : 'Demo Preview'}
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && !onCloseMobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#A5B4CC] hover:text-[#F8FAFC] hover:bg-white/10 transition cursor-pointer"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-[#A5B4CC] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav Links */}
      <nav aria-label={`${portal.name} navigation`} className="flex-1 overflow-y-auto p-3 space-y-1">
        {portal.navItems.map(({ path, label, icon: ItemIcon }) => (
          <NavLink
            key={path}
            to={`${basePath}/${path}`}
            onClick={onCloseMobile}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} py-2.5 rounded-xl text-sm font-medium border transition-all duration-150 ${
                isActive
                  ? 'text-[#F8FAFC] font-semibold'
                  : 'border-transparent text-[#A5B4CC] hover:bg-white/8 hover:text-[#F8FAFC]'
              }`
            }
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--portal-soft)',
                    borderColor: 'var(--portal-border)',
                    boxShadow: '0 0 18px var(--portal-glow)',
                    color: '#F8FAFC',
                  }
                : undefined
            }
          >
            <ItemIcon
              className="w-[18px] h-[18px] shrink-0"
              style={{ color: 'inherit' }}
              aria-hidden="true"
            />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        <Link
          to="/"
          onClick={onCloseMobile}
          title={collapsed ? 'Back to Portal Selection' : undefined}
          className="glass-btn-ghost w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>All Portals</span>}
        </Link>
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onPortalLogout();
          }}
          title={collapsed ? 'Logout' : undefined}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/12 border border-rose-400/25 hover:bg-rose-500/20 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}
