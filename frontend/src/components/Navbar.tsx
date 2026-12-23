import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  LogOut,
  Menu,
  Search,
  UserCircle2,
} from 'lucide-react';
import type { PortalConfig } from '../config/portalConfig';
import { useAuth } from '../hooks/useAuth';

interface NavbarProps {
  portal: PortalConfig;
  isLiveWorkspace: boolean;
  onMenuToggle?: () => void;
  onPortalLogout: () => void;
  alerts?: Array<{ id: string; title: string; detail: string }>;
}

export function Navbar({
  portal,
  isLiveWorkspace,
  onMenuToggle,
  onPortalLogout,
  alerts = [],
}: NavbarProps) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const currentNav = portal.navItems.find((item) =>
    location.pathname.endsWith(`/${item.path}`)
  );
  const pageTitle = currentNav?.label ?? portal.name;
  const displayName = isLiveWorkspace && user ? user.email : `${portal.shortLabel} Demo User`;

  return (
    <header className="glass-header sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile Toggle + Breadcrumb & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-xl text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#A5B4CC]">
            <Link to="/" className="hover:text-[#F8FAFC] transition">
              SmartFood AI
            </Link>
            <span>/</span>
            <span style={{ color: 'var(--portal-secondary)' }} className="font-semibold">
              {portal.shortLabel}
            </span>
          </div>
          <p className="text-sm font-bold text-[#F8FAFC] leading-tight truncate">{pageTitle}</p>
        </div>
      </div>

      {/* Right: Search + AI Shortcut + Notifications + Profile + Logout */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden xl:flex items-center relative">
          <Search className="w-3.5 h-3.5 text-[#A5B4CC] absolute left-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Quick search..."
            className="glass-input pl-8 pr-3 py-1.5 text-xs w-44"
          />
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((p) => !p);
              setProfileOpen(false);
            }}
            aria-label="Toggle notifications"
            className="glass-btn-ghost relative p-2 rounded-xl cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#F8FAFC]" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {alerts.length > 9 ? '9+' : alerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 glass-card overflow-hidden z-50 border border-white/15">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <p className="text-xs font-bold text-[#F8FAFC]">Notifications</p>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs text-[#A5B4CC] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {alerts.length === 0 ? (
                <p className="px-4 py-6 text-xs text-[#A5B4CC] text-center">No urgent alerts.</p>
              ) : (
                <ul className="divide-y divide-white/10 max-h-60 overflow-y-auto">
                  {alerts.slice(0, 6).map((a) => (
                    <li key={a.id} className="px-4 py-3 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F8FAFC] truncate">{a.title}</p>
                        <p className="text-[11px] text-[#A5B4CC]">{a.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((p) => !p);
              setNotifOpen(false);
            }}
            className="glass-btn-ghost inline-flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer"
          >
            <UserCircle2
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--portal-secondary)' }}
            />
            <span className="hidden md:inline text-xs font-medium text-[#F8FAFC] truncate max-w-[140px]">
              {displayName}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 glass-card overflow-hidden z-50 border border-white/15">
              <div className="px-4 py-3 border-b border-white/10 bg-black/20">
                <p className="text-xs font-bold text-[#F8FAFC] truncate">{displayName}</p>
                <p className="text-[11px] font-medium" style={{ color: 'var(--portal-secondary)' }}>
                  {isLiveWorkspace ? 'Live Authenticated Session' : 'Demo Preview Mode'}
                </p>
              </div>
              <div className="p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(`/${portal.id}/settings`);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                >
                  Portal Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                >
                  Portal Selection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onPortalLogout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                >
                  Logout of {portal.shortLabel}
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onPortalLogout}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/25 text-xs font-semibold text-rose-300 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
