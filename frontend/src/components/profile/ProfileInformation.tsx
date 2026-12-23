import { Calendar, Mail, MapPin, Phone, User } from 'lucide-react';
import type { UserProfile } from '../../types';

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-sm font-medium text-slate-900 mt-1 break-words">{value || 'Not provided'}</p>
    </div>
  );
}

export function ProfileInformation({ user }: { user: UserProfile }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
      <div className="flex items-center gap-2">
        <User className="w-5 h-5 text-emerald-600" />
        <h3 className="text-base font-semibold text-slate-900">Personal Information</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <Field label="Full Name" value={user.full_name} />
        <Field label="Username" value={`@${user.username}`} />
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Mail className="w-3.5 h-3.5" /> Email Address
          </p>
          <p className="text-sm font-medium text-slate-900 mt-1 break-all">{user.email}</p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" /> Phone Number
          </p>
          <p className="text-sm font-medium text-slate-900 mt-1">{user.phone || 'Not provided'}</p>
        </div>
        <Field label="Gender" value={user.gender} />
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> Date of Birth
          </p>
          <p className="text-sm font-medium text-slate-900 mt-1">{user.date_of_birth || 'Not provided'}</p>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
          Address Details
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2 lg:col-span-4">
            <Field label="Street Address" value={user.address} />
          </div>
          <Field label="City" value={user.city} />
          <Field label="State" value={user.state} />
          <Field label="Country" value={user.country} />
        </div>
      </div>
    </div>
  );
}
