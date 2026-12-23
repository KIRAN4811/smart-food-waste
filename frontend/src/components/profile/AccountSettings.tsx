import { useState } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, profileApi } from '../../services/api';
import { ConfirmDialog } from '../ConfirmDialog';
import { AccountInformation } from './AccountInformation';
import type { UserProfile } from '../../types';

export function AccountSettings({ user }: { user: UserProfile }) {
  const { logout, clearSession } = useAuth();
  const { showToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    showToast('info', 'You have been logged out.');
  };

  const handleDeleteAccount = async () => {
    try {
      const res = await profileApi.deleteAccount();
      clearSession();
      showToast('success', res.message);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <AccountInformation user={user} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Sign Out</h3>
            <p className="text-sm text-slate-500 mt-1">
              End your current session on this browser and clear your JWT token.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-fit inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>

        <div className="bg-rose-50/60 rounded-2xl border border-rose-200 p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-rose-900">Danger Zone</h3>
            <p className="text-sm text-rose-800 mt-1">
              Permanently delete your user account and remove your profile picture. This cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="w-fit inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleDeleteAccount()}
        title="Permanently Delete Account?"
        message={`Are you sure you want to permanently delete "${user.full_name}" (@${user.username})? Your profile data and avatar will be removed immediately.`}
        confirmLabel="Yes, Delete Account"
      />
    </div>
  );
}
