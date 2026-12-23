import { Building2 } from 'lucide-react';
import { PORTAL_CONFIGS } from '../../config/portalConfig';
import type { UserProfile } from '../../types';

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-sm font-medium text-slate-900 mt-1 break-words">{value || 'Not provided'}</p>
    </div>
  );
}

export function OrganizationInformation({ user }: { user: UserProfile }) {
  const orgLabel = PORTAL_CONFIGS[user.organization_type]?.orgOptionLabel ?? user.organization_type;
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Building2 className="w-5 h-5 text-emerald-600" />
        <h3 className="text-base font-semibold text-slate-900">Organization &amp; Role Details</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <Field label="Organization Name" value={user.organization_name} />
        <Field label="Organization Type" value={orgLabel} />
        <Field label="Designation" value={user.designation} />
        <Field label="Department" value={user.department} />
        <Field label="Employee ID" value={user.employee_id} />
      </div>
    </div>
  );
}
