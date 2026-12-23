import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { AccountSettings } from '../components/profile/AccountSettings';
import { ChangePasswordForm } from '../components/profile/ChangePasswordForm';
import { useAuth } from '../hooks/useAuth';

export function SettingsPage({ portalPath }: { portalPath?: string }) {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          subtitle="Portal preferences and account security options."
        />
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#059669] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Demo Preview Mode Active</h2>
              <p className="text-sm text-[#64748B] mt-1">
                Sign in with a real organisation account to update passwords, manage profile
                details, and persist records in SQLite.
              </p>
            </div>
          </div>
          <Link
            to={portalPath ? `/${portalPath}/login` : '/'}
            className="shrink-0 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition"
          >
            Go to Portal Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage account security, password, session sign out, and account lifecycle."
      />
      <AccountSettings user={user} />
      <ChangePasswordForm />
    </div>
  );
}
