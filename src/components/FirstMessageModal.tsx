import { useEffect, useState } from 'react';
import { X, Copy, ExternalLink, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  buildWhatsAppDeepLink,
  type FirstMessageOption,
  type LeadRecord,
  type SettingsRecord,
} from '../shared/schema';
import { generateFirstMessages } from '../lib/api';

interface FirstMessageModalProps {
  lead: LeadRecord | null;
  settings: SettingsRecord;
  onClose: () => void;
  onMarkSent: (lead: LeadRecord, option: FirstMessageOption) => Promise<void>;
  onCopy: (text: string) => void;
}

export function FirstMessageModal({
  lead,
  settings,
  onClose,
  onMarkSent,
  onCopy,
}: FirstMessageModalProps) {
  const [options, setOptions] = useState<FirstMessageOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);

  const fetchOptions = async (targetLead: LeadRecord) => {
    setLoading(true);
    setError(null);
    try {
      const generated = await generateFirstMessages(targetLead, settings);
      setOptions(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate first outreach options.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (lead && lead.status !== 'DNC') {
      void fetchOptions(lead);
    } else {
      setOptions([]);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id]);

  if (!lead) return null;
  const isDnc = lead.status === 'DNC';

  const handleMarkSent = async (idx: number, opt: FirstMessageOption) => {
    setSavingIdx(idx);
    try {
      await onMarkSent(lead, opt);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log message.');
    } finally {
      setSavingIdx(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-msg-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111B21] border border-[#222E35] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222E35]">
          <div className="min-w-0 pr-3">
            <h2 id="first-msg-title" className="text-base font-semibold text-[#E9EDEF] truncate">
              First Outreach · {lead.name}
            </h2>
            <p className="text-xs text-[#8696A0] mt-0.5 truncate">
              {lead.business_type} · {lead.city} · <span className="font-mono tabular-nums">{lead.phone_e164}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8696A0] hover:text-[#E9EDEF] hover:bg-[#182229] -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {isDnc ? (
            <div className="flex items-start gap-3 rounded-xl border border-[#F25C54]/40 bg-[#F25C54]/10 p-4 text-sm text-[#F25C54]">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Outbound Blocked (Do Not Contact)</p>
                <p className="text-xs text-[#E9EDEF]/80 mt-1">
                  This prospect opted out. Deep-links and outreach drafting are disabled to respect their request.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[#8696A0]">
                  Safe 1-to-1 WhatsApp deep-links (`wa.me`). No automated mass blasting.
                </p>
                <button
                  type="button"
                  onClick={() => void fetchOptions(lead)}
                  disabled={loading}
                  className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#222E35] text-xs font-medium text-[#E9EDEF] hover:bg-[#182229] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
              </div>

              {!lead.consent_checked && (
                <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#F59E0B]">
                  Note: Opt-in consent is unchecked for this lead. Confirm permission before sending outreach.
                </div>
              )}

              {loading && (
                <div className="space-y-3">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#222E35] bg-[#182229] p-4 space-y-2.5 animate-pulse"
                    >
                      <div className="h-3 w-28 bg-[#222E35] rounded" />
                      <div className="h-3 w-full bg-[#222E35] rounded" />
                      <div className="h-3 w-4/5 bg-[#222E35] rounded" />
                    </div>
                  ))}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-[#F25C54]/40 bg-[#F25C54]/10 p-3.5 text-sm text-[#F25C54]">
                  {error}
                </div>
              )}

              {!loading &&
                options.map((opt, idx) => (
                  <div
                    key={`${opt.label}-${idx}`}
                    className="rounded-xl border border-[#00A884]/35 bg-[#182229] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#00A884]">{opt.label}</span>
                      <span className="text-[#8696A0] capitalize">{opt.language}</span>
                    </div>
                    <p className="text-sm text-[#E9EDEF] whitespace-pre-wrap leading-relaxed">
                      {opt.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={buildWhatsAppDeepLink(lead.phone_e164, opt.message)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold px-4 hover:bg-[#06cf9c] transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Open in WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => onCopy(opt.message)}
                        className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#222E35] bg-[#111B21] text-sm font-medium text-[#E9EDEF] hover:bg-[#202C33] transition-colors whitespace-nowrap"
                      >
                        <Copy className="w-4 h-4" />
                        Copy
                      </button>
                      <button
                        type="button"
                        disabled={savingIdx === idx}
                        onClick={() => void handleMarkSent(idx, opt)}
                        className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#00A884]/40 text-sm font-medium text-[#00A884] hover:bg-[#00A884]/10 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {savingIdx === idx ? 'Logging...' : 'Mark as Sent'}
                      </button>
                    </div>
                  </div>
                ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
