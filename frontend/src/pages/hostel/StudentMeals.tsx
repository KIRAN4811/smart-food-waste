import { useEffect, useState } from 'react';
import { Save, Users } from 'lucide-react';
import { DemoCrudModule } from '../../components/DemoCrudModule';
import { PageHeader } from '../../components/PageHeader';
import { HOSTEL_DEMO } from '../../data/portalDemoData';
import { useToast } from '../../hooks/useToast';
import { portalsApi } from '../../services/api';

interface StudentMealsProps {
  isLiveWorkspace: boolean;
}

export function StudentMeals({ isLiveWorkspace }: StudentMealsProps) {
  const { showToast } = useToast();
  const [residents, setResidents] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLiveWorkspace) return;
    portalsApi
      .hostelSummary()
      .then((res) => setResidents(res.total_residents))
      .catch(() => {});
  }, [isLiveWorkspace]);

  const handleSaveResidents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLiveWorkspace) {
      showToast('info', 'Demo preview: resident count updated locally.');
      return;
    }
    setSaving(true);
    try {
      await portalsApi.updateHostelResidents(residents);
      showToast('success', 'Hostel registered student count saved to SQLite.');
    } catch {
      showToast('error', 'Could not save resident count.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {isLiveWorkspace && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-[#1E293B]">Registered Hostel Residents (Live SQLite)</h2>
          </div>
          <form onSubmit={handleSaveResidents} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                Total Registered Students
              </label>
              <input
                type="number"
                min={0}
                value={residents}
                onChange={(e) => setResidents(Number(e.target.value))}
                className="w-48 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold disabled:opacity-60 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Count'}
            </button>
          </form>
        </div>
      )}

      {!isLiveWorkspace ? (
        <DemoCrudModule
          title="Student Meal Management"
          subtitle="Record daily student meal attendance across hostel blocks before kitchen prep starts."
          accentHex="#2563EB"
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'hostelBlock', label: 'Hostel Block' },
            { key: 'mealType', label: 'Meal' },
            { key: 'registered', label: 'Registered' },
            { key: 'attending', label: 'Attending' },
            { key: 'status', label: 'Status', isBadge: true },
          ]}
          initialRows={HOSTEL_DEMO.attendanceRecords.map((r) => ({ ...r, id: String(r.id) }))}
          addFields={[
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'hostelBlock', label: 'Hostel Block', placeholder: 'Block C' },
            { key: 'mealType', label: 'Meal Type', placeholder: 'Breakfast / Lunch / Dinner' },
            { key: 'registered', label: 'Registered', type: 'number' },
            { key: 'attending', label: 'Attending', type: 'number' },
            { key: 'status', label: 'Status', placeholder: 'Confirmed' },
          ]}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <PageHeader
            title="Attendance Planning Notes"
            subtitle="Use the Breakfast, Lunch, and Dinner management tabs to record exact meal preparation quantities linked to your resident count."
          />
        </div>
      )}
    </div>
  );
}
