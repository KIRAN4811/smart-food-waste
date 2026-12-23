import { CheckCircle2, ShieldCheck, Utensils } from 'lucide-react';
import { LiquidOrbs } from '../../components/LiquidOrbs';
import { PortalLoginForm } from '../../components/PortalLoginForm';

export function CanteenLogin() {
  return (
    <div data-portal="canteen" className="liquid-canvas grid grid-cols-1 lg:grid-cols-12">
      <LiquidOrbs />
      <aside className="relative z-10 lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-[#06101F]"
              style={{
                background: 'linear-gradient(135deg, #10B981, #34D399)',
                boxShadow: '0 0 28px rgba(16,185,129,0.4)',
              }}
            >
              <Utensils className="w-6 h-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#F8FAFC]">Canteen Portal</p>
              <p className="text-xs text-[#34D399] font-medium">SmartFood AI • Campus Dining</p>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-[#F8FAFC]">
            Intelligent meal planning for campus canteens.
          </h1>
          <p className="mt-4 text-sm text-[#A5B4CC] leading-relaxed max-w-md">
            Track breakfast, lunch, and snack demand with fluid glass analytics, leftover tracking,
            and smart preparation guidance.
          </p>
          <ul className="mt-7 space-y-3">
            {[
              'Daily meal preparation & sales insights',
              'Historical food demand calculator',
              'Plate-level waste & leftover tracking',
              'Groq-ready AI Planning Assistant',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A5B4CC] border-t border-white/10 pt-4">
          <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
          <span>Isolated emerald workspace powered by FastAPI &amp; Supabase PostgreSQL.</span>
        </div>
      </aside>
      <main className="relative z-10 lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <PortalLoginForm
          portalType="canteen"
          accentHex="#10B981"
          subtitle="Sign in to manage daily meals & waste"
          emailPlaceholder="canteen.admin@college.edu or username"
        />
      </main>
    </div>
  );
}
