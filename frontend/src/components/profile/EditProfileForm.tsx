import { useState, type FormEvent } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, profileApi } from '../../services/api';
import { PORTAL_CONFIGS } from '../../config/portalConfig';
import type { UserProfile } from '../../types';

interface EditProfileFormProps {
  user: UserProfile;
  onSaved: (updated: UserProfile) => void;
  onCancel: () => void;
}

export function EditProfileForm({ user, onSaved, onCancel }: EditProfileFormProps) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    full_name: user.full_name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    gender: user.gender ?? '',
    date_of_birth: user.date_of_birth ?? '',
    address: user.address,
    city: user.city,
    state: user.state,
    country: user.country,
    organization_name: user.organization_name,
    designation: user.designation,
    department: user.department ?? '',
    employee_id: user.employee_id ?? '',
  });

  const validate = () => {
    const next: Record<string, string> = {};
    if (form.full_name.trim().length < 2) next.full_name = 'Full name must be at least 2 characters.';
    if (!/^[a-zA-Z0-9_.-]{3,60}$/.test(form.username.trim())) {
      next.username = 'Username must be 3–60 chars (letters, numbers, _, ., -).';
    }
    if (!form.email.includes('@') || !form.email.split('@')[1]?.includes('.')) {
      next.email = 'Enter a valid email address.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const updated = await profileApi.update({
        full_name: form.full_name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        gender: form.gender.trim() || null,
        date_of_birth: form.date_of_birth || null,
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim(),
        organization_name: form.organization_name.trim(),
        designation: form.designation.trim(),
        department: form.department.trim() || null,
        employee_id: form.employee_id.trim() || null,
      });
      onSaved(updated);
      showToast('success', 'Profile updated successfully.');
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
      className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-6"
    >
      <div>
        <h3 className="text-base font-semibold text-slate-900">Edit Profile &amp; Organization Details</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Account role and status are managed by system policy and cannot be changed here.
        </p>
      </div>

      {/* Personal Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label htmlFor="ep-name" className="block text-sm font-medium text-slate-700 mb-1">
            Full Name *
          </label>
          <input
            id="ep-name"
            type="text"
            value={form.full_name}
            onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
          {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name}</p>}
        </div>
        <div>
          <label htmlFor="ep-username" className="block text-sm font-medium text-slate-700 mb-1">
            Username *
          </label>
          <input
            id="ep-username"
            type="text"
            value={form.username}
            onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
          {errors.username && <p className="mt-1 text-xs text-rose-600">{errors.username}</p>}
        </div>
        <div>
          <label htmlFor="ep-email" className="block text-sm font-medium text-slate-700 mb-1">
            Email Address *
          </label>
          <input
            id="ep-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="ep-phone" className="block text-sm font-medium text-slate-700 mb-1">
            Phone Number
          </label>
          <input
            id="ep-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-gender" className="block text-sm font-medium text-slate-700 mb-1">
            Gender (optional)
          </label>
          <select
            id="ep-gender"
            value={form.gender}
            onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">Prefer not to say</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Non-binary">Non-binary</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="ep-dob" className="block text-sm font-medium text-slate-700 mb-1">
            Date of Birth (optional)
          </label>
          <input
            id="ep-dob"
            type="date"
            value={form.date_of_birth}
            onChange={(e) => setForm((p) => ({ ...p, date_of_birth: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
      </div>

      {/* Address */}
      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <label htmlFor="ep-address" className="block text-sm font-medium text-slate-700 mb-1">
            Address
          </label>
          <textarea
            id="ep-address"
            rows={2}
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-city" className="block text-sm font-medium text-slate-700 mb-1">
            City
          </label>
          <input
            id="ep-city"
            type="text"
            value={form.city}
            onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-state" className="block text-sm font-medium text-slate-700 mb-1">
            State
          </label>
          <input
            id="ep-state"
            type="text"
            value={form.state}
            onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-country" className="block text-sm font-medium text-slate-700 mb-1">
            Country
          </label>
          <input
            id="ep-country"
            type="text"
            value={form.country}
            onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
      </div>

      {/* Organization */}
      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label htmlFor="ep-org" className="block text-sm font-medium text-slate-700 mb-1">
            Organization Name
          </label>
          <input
            id="ep-org"
            type="text"
            value={form.organization_name}
            onChange={(e) => setForm((p) => ({ ...p, organization_name: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Portal / Organisation Type
          </label>
          <div className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
            {PORTAL_CONFIGS[user.organization_type]?.orgOptionLabel ?? user.organization_type} (locked)
          </div>
        </div>
        <div>
          <label htmlFor="ep-desig" className="block text-sm font-medium text-slate-700 mb-1">
            Designation
          </label>
          <input
            id="ep-desig"
            type="text"
            value={form.designation}
            onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-dept" className="block text-sm font-medium text-slate-700 mb-1">
            Department (optional)
          </label>
          <input
            id="ep-dept"
            type="text"
            value={form.department}
            onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label htmlFor="ep-emp" className="block text-sm font-medium text-slate-700 mb-1">
            Employee ID (optional)
          </label>
          <input
            id="ep-emp"
            type="text"
            value={form.employee_id}
            onChange={(e) => setForm((p) => ({ ...p, employee_id: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </div>
    </form>
  );
}
