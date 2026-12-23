import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Database,
  Loader2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { PORTAL_CONFIGS } from '../config/portalConfig';
import { useToast } from '../hooks/useToast';
import { aiApi, getApiErrorMessage, type AIStatusOut } from '../services/api';
import type { OrganizationType } from '../types';

interface MessageBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: string;
}

const WELCOME_MESSAGE =
  "Hello! I'm your SmartFood AI Assistant. I can analyse your food demand, sales, inventory and waste data to help you make better decisions.";

const DEMO_SUGGESTIONS: Record<OrganizationType, string[]> = {
  canteen: [
    'How many meals were sold today?',
    'Which food item has the highest sales?',
    'How much food was wasted this week?',
    'Which food items are wasted the most?',
    'What is the current food inventory?',
  ],
  hostel: [
    'How many students attended breakfast today?',
    'What is the expected lunch demand?',
    'Show weekly food consumption.',
    'Compare breakfast, lunch and dinner demand.',
  ],
  restaurant: [
    "What are today's total orders?",
    'Which menu item sells the most?',
    'Which ingredients are running low?',
    "What is today's revenue?",
  ],
  retailer: [
    'Which products are near expiry?',
    'Which products have low stock?',
    'Which products are slow-moving?',
    'Show products with the highest unsold quantity.',
  ],
};

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;

    const renderInline = (content: string) =>
      content.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-[#F8FAFC]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={idx} className="italic opacity-90">
              {part.slice(1, -1)}
            </em>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[12px] font-mono"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={idx}>{part}</span>;
      });

    if (trimmed.startsWith('> ')) {
      return (
        <p key={i} className="mt-2 pl-3 border-l-2 border-white/25 text-xs text-[#A5B4CC]">
          {renderInline(trimmed.slice(2))}
        </p>
      );
    }
    if (trimmed.startsWith('- ')) {
      return (
        <p key={i} className="pl-2 flex gap-2">
          <span style={{ color: 'var(--portal-secondary)' }}>•</span>
          <span>{renderInline(trimmed.slice(2))}</span>
        </p>
      );
    }
    return <p key={i}>{renderInline(trimmed)}</p>;
  });
}

export function AIAssistantPage({
  portalType,
  isLiveWorkspace,
}: {
  portalType: OrganizationType;
  isLiveWorkspace: boolean;
}) {
  const portal = PORTAL_CONFIGS[portalType];
  const { showToast } = useToast();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [statusInfo, setStatusInfo] = useState<AIStatusOut | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>(DEMO_SUGGESTIONS[portalType]);
  const [messages, setMessages] = useState<MessageBubble[]>([
    { id: 'welcome', role: 'assistant', text: WELCOME_MESSAGE, source: 'system' },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLiveWorkspace) return;
    setLoadingHistory(true);
    setError(null);
    Promise.all([aiApi.status(), aiApi.suggestions(), aiApi.history()])
      .then(([st, sug, hist]) => {
        setStatusInfo(st);
        if (sug.suggestions.length > 0) setSuggestions(sug.suggestions);
        const restored: MessageBubble[] = [
          { id: 'welcome', role: 'assistant', text: WELCOME_MESSAGE, source: 'system' },
        ];
        for (const row of hist) {
          restored.push({ id: `u-${row.id}`, role: 'user', text: row.message });
          restored.push({
            id: `a-${row.id}`,
            role: 'assistant',
            text: row.response,
            source: row.source,
          });
        }
        setMessages(restored);
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoadingHistory(false));
  }, [isLiveWorkspace, portalType]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setError(null);
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);

    if (!isLiveWorkspace) {
      setMessages((prev) => [
        ...prev,
        {
          id: `demo-${Date.now()}`,
          role: 'assistant',
          source: 'demo_notice',
          text: `You are in **Demo Preview** mode for **${portal.name}**. Sign in with a real **${portal.shortLabel}** account at \`/${portalType}/login\` to query your live database records and save chat history.`,
        },
      ]);
      return;
    }

    setSending(true);
    try {
      const res = await aiApi.chat(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${res.history_id ?? Date.now()}`,
          role: 'assistant',
          text: res.answer,
          source: res.source,
        },
      ]);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          source: 'error',
          text: `Service unavailable: ${msg}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (!isLiveWorkspace) {
      setMessages([{ id: 'welcome', role: 'assistant', text: WELCOME_MESSAGE, source: 'system' }]);
      return;
    }
    try {
      await aiApi.clearHistory();
      setMessages([{ id: 'welcome', role: 'assistant', text: WELCOME_MESSAGE, source: 'system' }]);
      showToast('success', 'Conversation history cleared.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${portal.shortLabel} AI Assistant`}
        subtitle="Liquid-glass intelligence connected to parameterized database queries & optional Groq LLM."
        action={
          <button
            type="button"
            onClick={() => void handleClear()}
            className="glass-btn-ghost inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            Clear Conversation
          </button>
        }
      />

      {/* Status Pills */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border ${
            isLiveWorkspace && statusInfo?.database_connected
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
              : 'bg-amber-500/15 text-amber-200 border-amber-400/30'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          {isLiveWorkspace
            ? statusInfo?.database_connected
              ? `DB Connected (${statusInfo.database_dialect})`
              : 'DB Offline'
            : 'Demo Preview'}
        </span>

        {isLiveWorkspace && statusInfo && (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border ${
              statusInfo.llm_configured
                ? 'bg-blue-500/15 text-blue-300 border-blue-400/30'
                : 'bg-white/8 text-[#A5B4CC] border-white/15'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {statusInfo.llm_configured
              ? `Groq Ready (${statusInfo.llm_model})`
              : 'Groq Key Not Set (DB Summary Mode)'}
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Glass Chat Grid: Main Chat + Suggested Questions Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-9 glass-card overflow-hidden flex flex-col h-[580px]">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-black/20 shrink-0">
            <div className="flex items-center gap-3">
              <div className="ai-orb w-10 h-10 rounded-full shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#F8FAFC]">SmartFood AI Assistant</p>
                <p className="text-[11px]" style={{ color: 'var(--portal-secondary)' }}>
                  {portal.name} • Scoped to your authorized business
                </p>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
              style={{
                backgroundColor: 'var(--portal-soft)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-secondary)',
              }}
            >
              {isLiveWorkspace ? 'Online' : 'Preview'}
            </span>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
            {loadingHistory ? (
              <div className="flex items-center justify-center h-full text-sm text-[#A5B4CC] gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Restoring conversation history...
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed border ${
                      m.role === 'user'
                        ? 'text-[#06101F] font-medium border-white/25'
                        : m.source === 'security_guard' || m.source === 'error'
                          ? 'bg-rose-500/15 text-rose-100 border-rose-400/35'
                          : 'bg-white/8 text-slate-200 border-white/12'
                    }`}
                    style={
                      m.role === 'user'
                        ? {
                            background:
                              'linear-gradient(135deg, var(--portal-primary), var(--portal-secondary))',
                            boxShadow: '0 6px 20px var(--portal-glow)',
                          }
                        : undefined
                    }
                  >
                    {m.role === 'user' ? m.text : renderFormattedText(m.text)}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white/8 border border-white/12 rounded-2xl px-4 py-3 text-sm text-[#A5B4CC] inline-flex items-center gap-2">
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    style={{ color: 'var(--portal-secondary)' }}
                  />
                  Analysing database records...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-4 border-t border-white/10 bg-black/20 flex gap-2.5 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${portal.shortLabel.toLowerCase()} sales, demand, stock, or waste...`}
              disabled={sending}
              className="glass-input flex-1 px-4 py-2.5 text-sm disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>

        {/* Suggested Questions Glass Side Panel */}
        <aside className="xl:col-span-3 glass-card p-5 space-y-3 h-fit">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A5B4CC]">
            Suggested Questions
          </p>
          <div className="space-y-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendMessage(s)}
                disabled={sending}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 hover:border-white/25 text-xs text-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
