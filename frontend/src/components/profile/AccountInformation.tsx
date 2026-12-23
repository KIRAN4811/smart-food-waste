import { Shield } from 'lucide-react';
import { Badge } from '../Badge';
import type { UserProfile } from '../../types';

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  const dt = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AccountInformation({ user }: { user: UserProfile }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Shield className="w-5 h-5 text-emerald-600" />
        <h3 className="text-base font-semibold text-slate-900">Account Information</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">User ID</p>
          <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">#{user.id}</p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">Account Status</p>
          <div className="mt-1.5">
            <Badge label={user.account_status} tone={user.account_status === 'Active' ? 'emerald' : 'rose'} />
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">Account Role</p>
          <div className="mt-1.5">
            <Badge label={user.role} tone="sky" />
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">Account Created</p>
          <p className="text-sm font-medium text-slate-900 mt-1">{formatTimestamp(user.created_at)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">Last Login</p>
          <p className="text-sm font-medium text-slate-900 mt-1">{formatTimestamp(user.last_login)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">Last Updated</p>
          <p className="text-sm font-medium text-slate-900 mt-1">{formatTimestamp(user.updated_at)}</p>
        </div>
      </div>
    </div>
  );
}
