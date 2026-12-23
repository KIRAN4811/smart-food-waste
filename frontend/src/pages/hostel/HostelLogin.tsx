import { Building, CheckCircle2, ShieldCheck } from 'lucide-react';
import { LiquidOrbs } from '../../components/LiquidOrbs';
import { PortalLoginForm } from '../../components/PortalLoginForm';

export function HostelLogin() {
  return (
    <div data-portal="hostel" className="liquid-canvas grid grid-cols-1 lg:grid-cols-12">
      <LiquidOrbs />
      <aside className="relative z-10 lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-[#06101F]"
              style={{
                background: 'linear-gradient(135deg, #3B82F6, #60A5FA)',
                boxShadow: '0 0 28px rgba(59,130,246,0.4)',
              }}
            >
              <Building className="w-6 h-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#F8FAFC]">Hostel Portal</p>
              <p className="text-xs text-[#60A5FA] font-medium">SmartFood AI • Residential Mess</p>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-[#F8FAFC]">
            Align mess cooking with real student attendance.
          </h1>
          <p className="mt-4 text-sm text-[#A5B4CC] leading-relaxed max-w-md">
            Manage registered residents, separate Breakfast, Lunch, and Dinner schedules, and reduce
            daily hostel leftovers.
          </p>
          <div className="mt-7 grid grid-cols-3 gap-3">
            {['Breakfast', 'Lunch', 'Dinner'].map((slot) => (
              <div key={slot} className="glass-card p-3 text-center rounded-xl">
                <p className="text-[11px] font-medium text-[#60A5FA]">Mess Slot</p>
                <p className="text-sm font-bold text-[#F8FAFC] mt-0.5">{slot}</p>
              </div>
            ))}
          </div>
          <ul className="mt-6 space-y-2.5">
            {[
              'Student attendance & resident tracking',
              'Weekly meal consumption analytics',
              'Smart waste monitoring reports',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-[#60A5FA] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A5B4CC] border-t border-white/10 pt-4">
          <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0" />
          <span>Isolated blue workspace powered by FastAPI &amp; Supabase PostgreSQL.</span>
        </div>
      </aside>
      <main className="relative z-10 lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <PortalLoginForm
          portalType="hostel"
          accentHex="#3B82F6"
          subtitle="Sign in to manage hostel mess operations"
          emailPlaceholder="warden@hostel.edu or username"
        />
      </main>
    </div>
  );
}
