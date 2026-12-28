import { useEffect, useState } from 'react';
import {
  Phone,
  Copy,
  ExternalLink,
  Save,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldAlert,
  Flame,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import {
  LEAD_STATUSES,
  buildWhatsAppDeepLink,
  detectOptOutPhrase,
  type AiReplyResult,
  type Language,
  type LeadRecord,
  type LeadStatus,
  type MessageRecord,
  type SettingsRecord,
} from '../shared/schema';
import { draftSalesReply } from '../lib/api';
import { formatShortTime, statusBorderColor, statusTextColor } from './StatusText';

interface AiChatTabProps {
  leads: LeadRecord[];
  selectedLeadId: string | null;
  messages: MessageRecord[];
  loadingMessages: boolean;
  settings: SettingsRecord;
  onSelectLead: (leadId: string) => void;
  onStatusChange: (lead: LeadRecord, nextStatus: LeadStatus, hotReason?: string, aiSummary?: string) => Promise<void>;
  onToggleAiPause: (lead: LeadRecord) => Promise<void>;
  onLogMessage: (
    lead: LeadRecord,
    sender: 'client' | 'ai_draft' | 'sent_by_ayush',
    content: string,
    language: Language,
  ) => Promise<void>;
  onUpdateLeadInsights: (
    lead: LeadRecord,
    patch: Partial<{ ai_summary: string; hot_reason: string; status: LeadStatus }>,
  ) => Promise<void>;
  onCopy: (text: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
  onOpenFirstMessage: (lead: LeadRecord) => void;
}

const QUICK_TEST_REPLIES = [
  'Free demo bana do',
  'Kitna charge hoga?',
  'Kal call karo',
  'Stop, mat bhejo',
];

export function AiChatTab({
  leads,
  selectedLeadId,
  messages,
  loadingMessages,
  settings,
  onSelectLead,
  onStatusChange,
  onToggleAiPause,
  onLogMessage,
  onUpdateLeadInsights,
  onCopy,
  onNotify,
  onOpenFirstMessage,
}: AiChatTabProps) {
  const activeLead = leads.find((l) => l.id === selectedLeadId) ?? leads[0] ?? null;

  const [clientInput, setClientInput] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftMeta, setDraftMeta] = useState<AiReplyResult | null>(null);
  const [savingHistory, setSavingHistory] = useState(false);
  const [dncBanner, setDncBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftText('');
    setDraftMeta(null);
    setErrorMsg(null);
    setDncBanner(false);
  }, [activeLead?.id]);

  if (!activeLead) {
    return (
      <div className="rounded-2xl bg-[#111B21] border border-[#222E35] p-10 text-center space-y-2">
        <MessageSquare className="w-8 h-8 text-[#8696A0] mx-auto" />
        <p className="text-sm font-medium text-[#E9EDEF]">No active leads to chat with</p>
        <p className="text-xs text-[#8696A0]">Add a business lead first in the Leads tab.</p>
      </div>
    );
  }

  const isDnc = activeLead.status === 'DNC';
  const isHot = activeLead.status === 'Hot';

  const handleSubmitClientReply = async (rawText?: string) => {
    const text = (rawText ?? clientInput).trim();
    if (!text) return;

    setErrorMsg(null);
    setDrafting(true);
    try {
      await onLogMessage(activeLead, 'client', text, 'hinglish');
      setClientInput('');

      // Check opt-out phrases immediately
      if (detectOptOutPhrase(text)) {
        setDncBanner(true);
        setDraftText('');
        setDraftMeta(null);
        await onUpdateLeadInsights(activeLead, {
          status: 'DNC',
          ai_summary: 'Client opted out and requested no further WhatsApp messages.',
          hot_reason: '',
        });
        onNotify('info', `${activeLead.name} marked DNC — outbound actions blocked.`);
        return;
      }

      if (activeLead.ai_paused) {
        onNotify('info', 'Client reply saved. AI drafting is paused (Manual Takeover active).');
        return;
      }

      if (isDnc) {
        onNotify('info', 'Lead is DNC — AI reply skipped.');
        return;
      }

      const result = await draftSalesReply(activeLead, settings, text, messages);
      setDraftText(result.reply);
      setDraftMeta(result);

      if (result.recommended_status === 'DNC') {
        setDncBanner(true);
        await onUpdateLeadInsights(activeLead, {
          status: 'DNC',
          ai_summary: result.short_summary,
          hot_reason: '',
        });
        onNotify('info', 'Opt-out detected — lead moved to DNC.');
      } else {
        const shouldPromoteHot = result.recommended_status === 'Hot' || result.should_call_now;
        await onUpdateLeadInsights(activeLead, {
          ai_summary: result.short_summary,
          hot_reason: result.hot_reason,
          ...(shouldPromoteHot && activeLead.status !== 'Closed' ? { status: 'Hot' } : {}),
        });
        if (shouldPromoteHot) {
          onNotify('info', 'Hot lead detected — ready for a closing call.');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to draft AI reply.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSaveDraftToHistory = async (asSender: 'ai_draft' | 'sent_by_ayush') => {
    if (!draftText.trim()) return;
    setSavingHistory(true);
    try {
      await onLogMessage(
        activeLead,
        asSender,
        draftText.trim(),
        draftMeta?.detected_language ?? 'hinglish',
      );
      if (asSender === 'sent_by_ayush') {
        setDraftText('');
        setDraftMeta(null);
        onNotify('success', 'Reply logged to WhatsApp thread history.');
      } else {
        onNotify('success', 'Draft saved to history.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save message.');
    } finally {
      setSavingHistory(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left thread list (desktop) */}
      <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col rounded-2xl bg-[#111B21] border border-[#222E35] overflow-hidden max-h-[calc(100vh-120px)]">
        <div className="px-4 py-3 border-b border-[#222E35] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#E9EDEF]">Active Threads</h2>
          <span className="text-xs font-mono tabular-nums text-[#8696A0]">{leads.length}</span>
        </div>
        <div className="overflow-y-auto divide-y divide-[#222E35]">
          {leads.map((lead) => {
            const active = lead.id === activeLead.id;
            return (
              <button
                key={lead.id}
                type="button"
                onClick={() => onSelectLead(lead.id)}
                className={`w-full text-left px-4 py-3 transition-colors space-y-1 ${
                  active ? 'bg-[#202C33]' : 'hover:bg-[#182229]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#E9EDEF] truncate">{lead.name}</span>
                  <span className={`text-[11px] font-semibold shrink-0 ${statusTextColor(lead.status)}`}>
                    {lead.status}
                  </span>
                </div>
                <p className="text-xs text-[#8696A0] truncate">
                  {lead.business_type} · {lead.city}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Chat Panel */}
      <section className="lg:col-span-8 xl:col-span-9 rounded-2xl bg-[#111B21] border border-[#222E35] overflow-hidden flex flex-col">
        {/* Top bar */}
        <div className="px-4 py-3 bg-[#182229] border-b border-[#222E35] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {/* Mobile lead picker */}
              <div className="lg:hidden mb-2">
                <label htmlFor="mobile-lead-select" className="sr-only">
                  Select Lead
                </label>
                <select
                  id="mobile-lead-select"
                  value={activeLead.id}
                  onChange={(e) => onSelectLead(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3 text-sm font-medium text-[#E9EDEF]"
                >
                  {leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.name} ({lead.status})
                    </option>
                  ))}
                </select>
              </div>
              <h2 className="hidden lg:block text-base font-semibold text-[#E9EDEF] truncate">
                {activeLead.name}
              </h2>
              <p className="text-xs text-[#8696A0] truncate">
                {activeLead.business_type} · {activeLead.city} ·{' '}
                <span className="font-mono tabular-nums">{activeLead.phone_e164}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              <label htmlFor="chat-status-select" className="sr-only">
                Lead status
              </label>
              <select
                id="chat-status-select"
                value={activeLead.status}
                onChange={(e) => void onStatusChange(activeLead, e.target.value as LeadStatus)}
                className={`min-h-[40px] rounded-lg border px-2.5 text-xs font-semibold ${statusBorderColor(activeLead.status)}`}
              >
                {LEAD_STATUSES.map((st) => (
                  <option key={st} value={st} className="bg-[#111B21] text-[#E9EDEF]">
                    {st}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void onToggleAiPause(activeLead)}
                className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  activeLead.ai_paused
                    ? 'border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#F59E0B]'
                    : 'border-[#222E35] bg-[#111B21] text-[#E9EDEF] hover:bg-[#202C33]'
                }`}
              >
                {activeLead.ai_paused ? (
                  <>
                    <PlayCircle className="w-4 h-4" />
                    Resume AI
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-4 h-4" />
                    Pause AI
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Hot Lead Call Banner */}
        {isHot && (
          <div className="px-4 py-3 bg-[#F25C54]/12 border-b border-[#F25C54]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <Flame className="w-4 h-4 text-[#F25C54] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-[#F25C54]">Ready for Call — Close Deal Manually</p>
                {activeLead.hot_reason && (
                  <p className="text-[#E9EDEF]/85 mt-0.5">{activeLead.hot_reason}</p>
                )}
              </div>
            </div>
            <a
              href={`tel:${activeLead.phone_e164}`}
              className="min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F25C54] text-[#0B141A] text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Phone className="w-3.5 h-3.5" />
              Call Now
            </a>
          </div>
        )}

        {/* DNC Opt-Out Banner */}
        {(isDnc || dncBanner) && (
          <div className="px-4 py-3 bg-[#F25C54]/10 border-b border-[#F25C54]/30 flex items-start gap-2.5 text-xs text-[#E9EDEF]">
            <ShieldAlert className="w-4 h-4 text-[#F25C54] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F25C54]">Do Not Contact (DNC) — Outbound Blocked</p>
              <p className="text-[#8696A0] mt-0.5">
                Opt-out phrase detected or status set to DNC. WhatsApp sending and AI drafting are disabled for this lead.
              </p>
            </div>
          </div>
        )}

        {/* Message Thread */}
        <div className="chat-wallpaper p-4 space-y-3 min-h-[260px] max-h-[380px] overflow-y-auto">
          {loadingMessages ? (
            <div className="space-y-2.5">
              <div className="h-12 w-3/4 rounded-xl bg-[#202C33]/60 animate-pulse" />
              <div className="h-12 w-2/3 ml-auto rounded-xl bg-[#005C4B]/40 animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-xs text-[#8696A0]">
                No messages logged yet. Generate a safe first outreach message or paste the client&apos;s reply below.
              </p>
              {!isDnc && (
                <button
                  type="button"
                  onClick={() => onOpenFirstMessage(activeLead)}
                  className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#00A884]/15 border border-[#00A884]/40 text-xs font-semibold text-[#00A884] hover:bg-[#00A884]/25"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate First Message
                </button>
              )}
            </div>
          ) : (
            messages.map((msg) => {
              const isClient = msg.sender === 'client';
              const isDraft = msg.sender === 'ai_draft';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isClient ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed space-y-1 ${
                      isClient
                        ? 'bg-[#202C33] text-[#E9EDEF] rounded-tl-sm'
                        : isDraft
                          ? 'bg-[#182229] text-[#E9EDEF] border border-dashed border-[#00A884]/60 rounded-tr-sm'
                          : 'bg-[#005C4B] text-[#E9EDEF] rounded-tr-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    <div className="flex items-center justify-end gap-2 text-[10px] text-[#E9EDEF]/60 font-mono tabular-nums">
                      <span>
                        {isClient ? 'Client' : isDraft ? 'Saved Draft' : 'Sent by Ayush'}
                      </span>
                      <span>·</span>
                      <span>{msg.language}</span>
                      {msg.created_at && (
                        <>
                          <span>·</span>
                          <span>{formatShortTime(msg.created_at)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Editable AI Draft Box (Never Auto-Sent) */}
        {draftText && !isDnc && (
          <div className="p-4 bg-[#182229] border-t border-dashed border-[#00A884]/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#00A884]">AI Draft Ready (Review Before Sending)</span>
                {draftMeta && (
                  <span className="text-[#8696A0]">
                    · {draftMeta.detected_language} · Suggested:{' '}
                    <strong className={statusTextColor(draftMeta.recommended_status)}>
                      {draftMeta.recommended_status}
                    </strong>
                  </span>
                )}
              </div>
              <span className="text-[11px] text-[#8696A0]">Never auto-sent</span>
            </div>

            {draftMeta?.short_summary && (
              <p className="text-xs text-[#8696A0]">Summary: {draftMeta.short_summary}</p>
            )}

            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded-xl bg-[#0B141A] border border-[#00A884]/40 px-3.5 py-2.5 text-sm text-[#E9EDEF] leading-relaxed resize-y"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopy(draftText)}
                className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#222E35] bg-[#111B21] text-sm font-medium text-[#E9EDEF] hover:bg-[#202C33] whitespace-nowrap"
              >
                <Copy className="w-4 h-4" />
                Copy
              </button>
              <a
                href={buildWhatsAppDeepLink(activeLead.phone_e164, draftText)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex-1 min-w-[170px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                Send via WhatsApp
              </a>
              <button
                type="button"
                disabled={savingHistory}
                onClick={() => void handleSaveDraftToHistory('sent_by_ayush')}
                className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#00A884]/40 text-sm font-medium text-[#00A884] hover:bg-[#00A884]/10 disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                {savingHistory ? 'Saving...' : 'Save to History'}
              </button>
            </div>
          </div>
        )}

        {/* Paste Client's Reply Input */}
        <div className="p-4 bg-[#111B21] border-t border-[#222E35] space-y-3">
          {errorMsg && (
            <div className="rounded-xl border border-[#F25C54]/40 bg-[#F25C54]/10 px-3.5 py-2.5 text-xs text-[#F25C54]">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-[#8696A0] shrink-0 mr-1">Quick test:</span>
            {QUICK_TEST_REPLIES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={drafting || isDnc}
                onClick={() => setClientInput(phrase)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#222E35] bg-[#182229] text-xs text-[#E9EDEF] hover:border-[#00A884]/50 disabled:opacity-40 whitespace-nowrap shrink-0 transition-colors"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmitClientReply();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              maxLength={2000}
              disabled={isDnc || drafting}
              value={clientInput}
              onChange={(e) => setClientInput(e.target.value)}
              placeholder={
                isDnc
                  ? 'Outbound blocked — lead is DNC'
                  : "Paste client's WhatsApp reply here..."
              }
              className="flex-1 min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/60 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isDnc || drafting || !clientInput.trim()}
              className="min-h-[44px] px-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {drafting ? 'Drafting...' : activeLead.ai_paused ? 'Log Reply' : 'Draft AI Reply'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
