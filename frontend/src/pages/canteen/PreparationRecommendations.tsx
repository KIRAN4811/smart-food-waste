import { ClipboardList } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { CANTEEN_DEMO } from '../../data/portalDemoData';
import { useAppData } from '../../hooks/useAppData';

interface PreparationRecommendationsProps {
  isLiveWorkspace: boolean;
}

export function PreparationRecommendations({ isLiveWorkspace }: PreparationRecommendationsProps) {
  const { foods, sales, wasteRecords } = useAppData();

  const rows = isLiveWorkspace
    ? foods.map((food) => {
        const foodSales = sales.filter((s) => s.food_id === food.id);
        const days = Math.max(1, new Set(foodSales.map((s) => s.date)).size);
        const totalSold = foodSales.reduce((acc, s) => acc + s.quantity_sold, 0);
        const avgSold = Math.round(totalSold / days);
        const prevWaste = wasteRecords
          .filter((w) => w.food_id === food.id)
          .reduce((acc, w) => acc + w.waste_quantity, 0);
        const action =
          totalSold === 0
            ? 'Record sales first'
            : prevWaste > avgSold * 0.15
              ? 'Reduce batch by 10%'
              : 'Maintain steady batch';
        return {
          id: food.id,
          item: food.name,
          mealType: food.category || 'General',
          avgSold,
          recommended: avgSold,
          previousWaste: prevWaste,
          action,
        };
      })
    : CANTEEN_DEMO.recommendations;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Preparation Recommendations"
        subtitle="Recommended batch quantities derived strictly from historical average sales and waste records (no buffer %)."
      />

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#059669]" />
          <h2 className="text-sm font-bold text-[#1E293B]">Daily Batch Planning Guide</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Food Item</th>
                <th className="px-4 py-3">Meal / Category</th>
                <th className="px-4 py-3">Avg. Daily Sold</th>
                <th className="px-4 py-3">Recommended Plates</th>
                <th className="px-4 py-3">Recorded Waste</th>
                <th className="px-4 py-3">Planning Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                    No food items found yet. Add menu items in Daily Meal Management.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#1E293B]">{r.item}</td>
                    <td className="px-4 py-3 text-[#64748B]">{r.mealType}</td>
                    <td className="px-4 py-3 tabular-nums text-[#1E293B]">{r.avgSold}</td>
                    <td className="px-4 py-3 tabular-nums font-bold text-[#059669]">
                      {r.recommended} plates
                    </td>
                    <td className="px-4 py-3 tabular-nums text-rose-700">{r.previousWaste} plates</td>
                    <td className="px-4 py-3">
                      <Badge
                        label={r.action}
                        tone={
                          /reduce/i.test(r.action)
                            ? 'amber'
                            : /record/i.test(r.action)
                              ? 'slate'
                              : 'emerald'
                        }
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
