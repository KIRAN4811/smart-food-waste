import { Building2, Pencil, ShieldCheck } from 'lucide-react';
import { Badge } from '../Badge';
import { ProfileAvatar } from './ProfileAvatar';
import type { UserProfile } from '../../types';

interface ProfileHeaderProps {
  user: UserProfile;
  onUserChange: (updated: UserProfile) => void;
  onEditClick: () => void;
  editing: boolean;
}

export function ProfileHeader({ user, onUserChange, onEditClick, editing }: ProfileHeaderProps) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden mb-6">
      <div className="h-24 bg-gradient-to-r from-emerald-600 via-emerald-700 to-slate-900" />
      <div className="px-6 pb-6 -mt-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <ProfileAvatar user={user} onUserChange={onUserChange} editable />
          <div className="pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{user.full_name}</h2>
              <Badge label={user.role} tone="emerald" />
              <Badge label={user.account_status} tone={user.account_status === 'Active' ? 'sky' : 'rose'} />
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              @{user.username} • {user.email}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                {user.organization_name || 'No organization set'} ({user.organization_type})
              </span>
              {user.designation && (
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {user.designation}
                </span>
              )}
            </div>
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={onEditClick}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer shadow-xs shrink-0"
          >
            <Pencil className="w-4 h-4" />
            Edit Profile
          </button>
        )}
      </div>
    </section>
  );
}
