import { useState } from 'react';
import { Phone, Sparkles, CheckCircle2, ArrowDownLeft, MessageSquare } from 'lucide-react';
import type { LeadRecord, SettingsRecord } from '../shared/schema';
import { generateCallScript } from '../lib/api';

interface CallQueueTabProps {
  leads: LeadRecord[];
  settings: SettingsRecord;
  onMarkClosed: (lead: LeadRecord) => Promise<void>;
  onMoveWarm: (lead: LeadRecord) => Promise<void>;
  onOpenChat: (leadId: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export function CallQueueTab({
  leads,
  settings,
  onMarkClosed,
  onMoveWarm,
  onOpenChat,
  onNotify,
}: CallQueueTabProps) {
  const hotLeads = leads.filter((l) => l.status === 'Hot');
  const [scripts, setScripts] = useState<Record<string, string[]>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleGenerateScript = async (lead: LeadRecord) => {
    setLoadingId(lead.id);
    try {
      const lines = await generateCallScript(lead, settings);
      setScripts((prev) => ({ ...prev, [lead.id]: lines }));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate call script.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#E9EDEF]">Hot Call Queue</h2>
          <p className="text-xs text-[#8696A0] mt-0.5">
            Only Hot leads ready for {settings.founder_name} to call and close pricing personally.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#F25C54] font-semibold">
          {hotLeads.length} ready to call
        </span>
      </div>

      {hotLeads.length === 0 ? (
        <div className="rounded-2xl bg-[#111B21] border border-[#222E35] p-10 text-center space-y-2">
          <Phone className="w-7 h-7 text-[#8696A0] mx-auto" />
          <p className="text-sm font-medium text-[#E9EDEF]">Call queue is empty</p>
          <p className="text-xs text-[#8696A0] max-w-sm mx-auto">
            When a prospect asks for pricing, timeline, or a callback in AI Chat, they will automatically appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {hotLeads.map((lead) => {
            const scriptLines = scripts[lead.id];
            const isLoading = loadingId === lead.id;
            return (
              <article
                key={lead.id}
                className="rounded-2xl bg-[#111B21] border border-[#F25C54]/35 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#E9EDEF] truncate">{lead.name}</h3>
                    <p className="text-xs text-[#8696A0] mt-0.5">
                      {lead.business_type} · {lead.city} ·{' '}
                      <span className="font-mono tabular-nums text-[#E9EDEF]">{lead.phone_e164}</span>
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#F25C54] shrink-0">Hot · Call Now</span>
                </div>

                {lead.hot_reason && (
                  <div className="rounded-xl bg-[#F25C54]/10 border border-[#F25C54]/25 px-3.5 py-2.5 text-xs text-[#E9EDEF]">
                    <span className="font-semibold text-[#F25C54]">Why Hot: </span>
                    {lead.hot_reason}
                  </div>
                )}

                {lead.ai_summary && (
                  <p className="text-xs text-[#8696A0] leading-relaxed">
                    <span className="text-[#E9EDEF]/90 font-medium">Summary: </span>
                    {lead.ai_summary}
                  </p>
                )}

                {scriptLines && scriptLines.length > 0 && (
                  <div className="rounded-xl bg-[#182229] border border-[#222E35] p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-[#00A884]">
                      4-Line Hindi / Hinglish Call Cheat-Sheet
                    </p>
                    <ol className="space-y-1.5 text-xs text-[#E9EDEF] leading-relaxed list-decimal list-inside">
                      {scriptLines.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`tel:${lead.phone_e164}`}
                    className="min-h-[44px] flex-1 min-w-[140px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F25C54] text-[#0B141A] text-sm font-semibold hover:opacity-90 whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4" />
                    Call Now
                  </a>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleGenerateScript(lead)}
                    className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#00A884]/40 bg-[#00A884]/10 text-xs font-semibold text-[#00A884] hover:bg-[#00A884]/20 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    {isLoading ? 'Generating...' : scriptLines ? 'Refresh Script' : 'Call Script'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(lead.id)}
                    className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#222E35] bg-[#182229] text-xs font-medium text-[#E9EDEF] hover:bg-[#202C33] whitespace-nowrap"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Chat
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#222E35]">
                  <button
                    type="button"
                    onClick={() => void onMarkClosed(lead)}
                    className="min-h-[40px] flex-1 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#00A884]/40 text-xs font-medium text-[#00A884] hover:bg-[#00A884]/10 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Closed (Won)
                  </button>
                  <button
                    type="button"
                    onClick={() => void onMoveWarm(lead)}
                    className="min-h-[40px] flex-1 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#222E35] text-xs font-medium text-[#F59E0B] hover:bg-[#182229] whitespace-nowrap"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Move to Warm
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
