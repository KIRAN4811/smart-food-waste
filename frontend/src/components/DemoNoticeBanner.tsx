import { Info } from 'lucide-react';

interface DemoNoticeBannerProps {
  portalName: string;
  assignedOrgName?: string;
}

export function DemoNoticeBanner({ portalName, assignedOrgName }: DemoNoticeBannerProps) {
  return (
    <div className="mb-5 rounded-2xl bg-amber-500/12 border border-amber-400/30 backdrop-blur-md px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
      <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
      <p>
        <strong className="text-amber-200">Demo Preview Mode:</strong> Viewing{' '}
        <strong>{portalName}</strong> with clearly labelled sample records. Live database data
        remains protected inside <strong>{assignedOrgName || 'your assigned organisation'}</strong>.
      </p>
    </div>
  );
}
