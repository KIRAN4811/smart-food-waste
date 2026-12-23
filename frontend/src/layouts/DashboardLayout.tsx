import { useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { AlertCircle, Boxes, Calculator, ChefHat, FileBarChart2, History, LayoutDashboard, Leaf, LogOut, Menu, RefreshCw, ShoppingBag, Trash2, UserCircle2, UtensilsCrossed, X } from 'lucide-react';
import { useAppData } from '../hooks/useAppData';
import { useAuth } from '../hooks/useAuth';
import { ProfileAvatar } from '../components/profile/ProfileAvatar';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/demand', label: 'Smart Demand Prediction', icon: Calculator },
  { to: '/foods', label: 'Food Management', icon: UtensilsCrossed },
  { to: '/preparation', label: 'Preparation', icon: ChefHat },
  { to: '/sales', label: 'Sales', icon: ShoppingBag },
  { to: '/waste', label: 'Food Waste', icon: Trash2 },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/history', label: 'Historical Data', icon: History },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

export function DashboardLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { dataMode, inventory, loading, error, refreshAll } = useAppData();
  const { user, setUser, logout } = useAuth();

  const lowStockCount = inventory.filter((item) =>
    ['Low Stock', 'Out of Stock', 'Expired'].includes(item.stock_status)
  ).length;

  const currentTitle =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    )?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-5 h-16 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Leaf className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 leading-tight truncate">
              Smart Food Waste
            </p>
            <p className="text-[11px] font-medium text-emerald-600 leading-tight">
              Management System
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </span>
            {to === '/inventory' && lowStockCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                {lowStockCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer sign out */}
      <div className="p-4 border-t border-slate-100 shrink-0 space-y-2.5">
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
          <p className="text-xs font-semibold text-slate-800">ML-Ready Architecture</p>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
            Active: Historical Math. Swappable forecasting service ready for future ML model.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-800 truncate">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={loading}
              title="Refresh data from database"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
              {dataMode === 'live' ? 'Live Database' : 'Sample Data'}
            </span>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 hover:border-emerald-300 transition"
              title="Open Profile"
            >
              {user ? (
                <>
                  <ProfileAvatar user={user} onUserChange={setUser} size="sm" />
                  <span className="hidden md:inline text-xs font-medium text-slate-800 max-w-[110px] truncate">
                    {user.full_name}
                  </span>
                </>
              ) : (
                <>
                  <UserCircle2 className="w-6 h-6 text-slate-500" />
                  <span className="hidden md:inline text-xs font-medium text-slate-700">Sign In</span>
                </>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-sm text-rose-900">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshAll()}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-rose-300 text-xs font-semibold text-rose-800 hover:bg-rose-100 transition cursor-pointer shrink-0"
              >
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
