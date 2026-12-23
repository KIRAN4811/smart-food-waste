import { useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useAppData } from '../../hooks/useAppData';

interface Message {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

const SUGGESTIONS = [
  'What is our current food waste percentage?',
  'Which items are low in stock?',
  'How many meals were prepared and sold?',
  'Which food item has the highest waste?',
];

export function AIAssistant({ isLiveWorkspace }: { isLiveWorkspace: boolean }) {
  const { dashboard, inventory } = useAppData();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isLiveWorkspace
        ? 'Hello! I am your rule-based Planning Assistant. I answer questions directly from your live SQLite records (deterministic summaries, not an external LLM or ML model). Ask me about waste percentage, stock alerts, or meal totals.'
        : 'Hello! You are in Demo Preview mode. This rule-based assistant summarizes clearly labelled sample figures (no external LLM or fake ML model). Try one of the quick questions below.',
    },
  ]);

  const replyTo = (question: string): string => {
    const q = question.toLowerCase();
    if (!isLiveWorkspace) {
      if (q.includes('waste') && q.includes('percent')) {
        return 'Demo summary: Estimated waste reduction is 18.4% vs. last week, with roughly 14.2 kg daily sample waste.';
      }
      if (q.includes('stock')) {
        return 'Demo summary: Switch to your assigned live workspace to inspect live SQLite inventory alerts.';
      }
      if (q.includes('highest')) {
        return 'Demo summary: Rice (4.8 kg) and Sambar (3.1 kg) are the highest sample waste items in the canteen preview.';
      }
      return 'Demo summary: Sample canteen prepared 840 plates and sold 785 plates. Use the Demand Calculator for exact historical calculations.';
    }

    if (q.includes('stock') || q.includes('inventory')) {
      const low = inventory.filter((i) => ['Low Stock', 'Out of Stock', 'Expired'].includes(i.stock_status));
      if (low.length === 0) return 'All SQLite inventory items currently show healthy stock levels.';
      return `You have ${low.length} inventory alert(s): ${low.map((i) => `${i.item_name} (${i.stock_status})`).join(', ')}.`;
    }
    if (q.includes('highest') || q.includes('most wasted')) {
      const top = dashboard?.food_waste_comparison?.[0];
      if (!top) return 'No food waste records exist yet in your database.';
      return `Highest recorded waste is ${top.food_name} with ${top.waste_quantity} discarded plates.`;
    }
    if (q.includes('waste')) {
      return `Current SQLite waste rate is ${dashboard?.food_waste_percentage ?? 0}% (${dashboard?.total_food_wasted ?? 0} discarded plates out of ${dashboard?.total_food_prepared ?? 0} prepared).`;
    }
    if (q.includes('prepared') || q.includes('sold') || q.includes('meal')) {
      return `Totals in SQLite: ${dashboard?.total_food_prepared ?? 0} plates prepared, ${dashboard?.total_food_sold ?? 0} sold, and ${dashboard?.total_customers ?? 0} customers served.`;
    }
    return `Here is your live snapshot: ${dashboard?.total_food_prepared ?? 0} prepared, ${dashboard?.total_food_sold ?? 0} sold, ${dashboard?.food_waste_percentage ?? 0}% waste, and ${dashboard?.low_stock_count ?? 0} low-stock alerts.`;
  };

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      { id: `a-${Date.now() + 1}`, role: 'assistant', text: replyTo(trimmed) },
    ]);
    setInput('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planning Assistant (Rule-Based)"
        subtitle="Deterministic Q&A grounded in your database summaries — no external LLM or fabricated predictions."
      />

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[520px]">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <MessageSquareText className="w-4 h-4 text-[#059669]" />
          <span className="text-sm font-bold text-[#1E293B]">SmartFood Planning Helper</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-xl px-4 py-3 text-sm leading-relaxed border ${
                  m.role === 'user'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-white text-[#1E293B] border-slate-200'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 bg-white border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium text-[#047857] transition cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about waste %, prepared plates, or stock alerts..."
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#1E293B] focus:outline-none focus:border-[#059669]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
