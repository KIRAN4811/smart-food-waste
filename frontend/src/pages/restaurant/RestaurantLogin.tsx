import { ChefHat, CheckCircle2, ShieldCheck } from 'lucide-react';
import { LiquidOrbs } from '../../components/LiquidOrbs';
import { PortalLoginForm } from '../../components/PortalLoginForm';

export function RestaurantLogin() {
  return (
    <div data-portal="restaurant" className="liquid-canvas grid grid-cols-1 lg:grid-cols-12">
      <LiquidOrbs />
      <main className="order-2 lg:order-1 relative z-10 lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <PortalLoginForm
          portalType="restaurant"
          accentHex="#F97316"
          subtitle="Sign in to manage kitchen orders & revenue"
          emailPlaceholder="chef@restaurant.com or username"
        />
      </main>
      <aside className="order-1 lg:order-2 relative z-10 lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-l border-white/10">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-[#06101F]"
              style={{
                background: 'linear-gradient(135deg, #F97316, #FB923C)',
                boxShadow: '0 0 28px rgba(249,115,22,0.4)',
              }}
            >
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#F8FAFC]">Restaurant Portal</p>
              <p className="text-xs text-[#FB923C] font-medium">SmartFood AI • Kitchen Ops</p>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-[#F8FAFC]">
            Optimize every dish, prep shift, and dinner rush.
          </h1>
          <p className="mt-4 text-sm text-[#A5B4CC] leading-relaxed max-w-md">
            Track live customer orders, best-selling dishes, ingredient stock alerts, and kitchen
            waste from one luminous workspace.
          </p>
          <ul className="mt-7 space-y-3">
            {[
              'Menu catalog & pricing management',
              'Dine-in, takeaway & delivery orders',
              'Kitchen batch prep coordination',
              'Revenue & waste analytics',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-[#FB923C] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A5B4CC] border-t border-white/10 pt-4">
          <ShieldCheck className="w-4 h-4 text-[#FB923C] shrink-0" />
          <span>Isolated orange workspace powered by FastAPI &amp; Supabase PostgreSQL.</span>
        </div>
      </aside>
    </div>
  );
}
