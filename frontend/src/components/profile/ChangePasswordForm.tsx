import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, profileApi } from '../../services/api';

export function ChangePasswordForm() {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!currentPassword) next.currentPassword = 'Enter your current password.';
    if (newPassword.length < 8) next.newPassword = 'New password must be at least 8 characters.';
    if (confirmPassword !== newPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await profileApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', res.message);
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4 max-w-lg"
    >
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="w-5 h-5 text-emerald-600" />
        <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
      </div>
      <p className="text-xs text-slate-500">
        Passwords are securely hashed with bcrypt and never stored in plain text.
      </p>

      <div>
        <label htmlFor="pw-current" className="block text-sm font-medium text-slate-700 mb-1">
          Current Password *
        </label>
        <input
          id="pw-current"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => {
            setCurrentPassword(e.target.value);
            setErrors((p) => ({ ...p, currentPassword: '' }));
          }}
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
        />
        {errors.currentPassword && (
          <p className="mt-1 text-xs text-rose-600">{errors.currentPassword}</p>
        )}
      </div>

      <div>
        <label htmlFor="pw-new" className="block text-sm font-medium text-slate-700 mb-1">
          New Password (min 8 characters) *
        </label>
        <input
          id="pw-new"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            setErrors((p) => ({ ...p, newPassword: '' }));
          }}
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
        />
        {errors.newPassword && <p className="mt-1 text-xs text-rose-600">{errors.newPassword}</p>}
      </div>

      <div>
        <label htmlFor="pw-confirm" className="block text-sm font-medium text-slate-700 mb-1">
          Confirm New Password *
        </label>
        <input
          id="pw-confirm"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setErrors((p) => ({ ...p, confirmPassword: '' }));
          }}
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
        />
        {errors.confirmPassword && (
          <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        Update Password
      </button>
    </form>
  );
}
