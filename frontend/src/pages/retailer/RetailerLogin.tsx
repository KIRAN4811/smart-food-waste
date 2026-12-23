import { CheckCircle2, ShieldCheck, ShoppingBasket } from 'lucide-react';
import { LiquidOrbs } from '../../components/LiquidOrbs';
import { PortalLoginForm } from '../../components/PortalLoginForm';

export function RetailerLogin() {
  return (
    <div data-portal="retailer" className="liquid-canvas grid grid-cols-1 lg:grid-cols-12">
      <LiquidOrbs />
      <main className="order-2 lg:order-1 relative z-10 lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <PortalLoginForm
          portalType="retailer"
          accentHex="#A855F7"
          subtitle="Sign in to track shelf stock & expiry dates"
          emailPlaceholder="manager@store.com or username"
        />
      </main>
      <aside className="order-1 lg:order-2 relative z-10 lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-l border-white/10">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-[#06101F]"
              style={{
                background: 'linear-gradient(135deg, #A855F7, #C084FC)',
                boxShadow: '0 0 28px rgba(168,85,247,0.4)',
              }}
            >
              <ShoppingBasket className="w-6 h-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#F8FAFC]">Retailer Portal</p>
              <p className="text-xs text-[#C084FC] font-medium">SmartFood AI • Grocery &amp; Retail</p>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-[#F8FAFC]">
            Stay ahead of shelf expiry and unsold inventory.
          </h1>
          <p className="mt-4 text-sm text-[#A5B4CC] leading-relaxed max-w-md">
            Track SKU batches, trigger timely markdowns or donations, and eliminate retail food
            spoilage.
          </p>
          <ul className="mt-7 space-y-3">
            {[
              'SKU catalog & category tracking',
              'Batch-level expiry date alerts',
              'Surplus clearance & donation workflows',
              'Low-stock alerts & product sales trends',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-[#C084FC] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A5B4CC] border-t border-white/10 pt-4">
          <ShieldCheck className="w-4 h-4 text-[#C084FC] shrink-0" />
          <span>Isolated purple workspace powered by FastAPI &amp; Supabase PostgreSQL.</span>
        </div>
      </aside>
    </div>
  );
}
