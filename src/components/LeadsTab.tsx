import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Trash2,
  MessageSquare,
  Send,
  Phone,
  Sparkles,
  CheckCircle2,
  ShieldBan,
  AlertCircle,
} from 'lucide-react';
import { LEAD_STATUSES, type LeadRecord, type LeadStatus } from '../shared/schema';
import { formatCsvCell, formatShortTime, statusTextColor } from './StatusText';

interface LeadsTabProps {
  leads: LeadRecord[];
  loading: boolean;
  hasDemoLeads: boolean;
  clearingDemo: boolean;
  seedingDemo: boolean;
  onOpenAddModal: () => void;
  onOpenChat: (leadId: string) => void;
  onOpenFirstMessage: (lead: LeadRecord) => void;
  onClearDemo: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onDeleteLead: (lead: LeadRecord) => Promise<void>;
  onExportSuccess: () => void;
}

type StatusFilter = 'All' | LeadStatus;

export function LeadsTab({
  leads,
  loading,
  hasDemoLeads,
  clearingDemo,
  seedingDemo,
  onOpenAddModal,
  onOpenChat,
  onOpenFirstMessage,
  onClearDemo,
  onLoadDemo,
  onDeleteLead,
  onExportSuccess,
}: LeadsTabProps) {
  const [filter, setFilter] = useState<StatusFilter>('All');
  const [search, setSearch] = useState('');

  const metrics = useMemo(() => {
    const total = leads.length;
    const warm = leads.filter((l) => l.status === 'Warm').length;
    const hot = leads.filter((l) => l.status === 'Hot').length;
    const closed = leads.filter((l) => l.status === 'Closed').length;
    const dnc = leads.filter((l) => l.status === 'DNC').length;
    return { total, warm, hot, closed, dnc };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (filter !== 'All' && lead.status !== filter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.business_type.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.phone_e164.includes(q)
      );
    });
  }, [leads, filter, search]);

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Business Type',
      'City',
      'Phone E.164',
      'Status',
      'Source',
      'Consent Opt-in',
      'Hot Reason',
      'AI Summary',
      'Notes',
      'Last Activity',
    ];
    const rows = leads.map((l) => [
      l.name,
      l.business_type,
      l.city,
      l.phone_e164,
      l.status,
      l.source,
      l.consent_checked ? 'Yes' : 'No',
      l.hot_reason,
      l.ai_summary,
      l.notes,
      l.last_message_at ? l.last_message_at.toISOString() : '',
    ]);
    const csv = [
      headers.map(formatCsvCell).join(','),
      ...rows.map((r) => r.map(formatCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vortex-salesdesk-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onExportSuccess();
  };

  return (
    <div className="space-y-5">
      {/* Compact Analytics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-[#111B21] border border-[#222E35] px-3.5 py-3">
          <p className="text-xs text-[#8696A0]">Total Leads</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#E9EDEF] mt-0.5">
            {metrics.total}
          </p>
        </div>
        <div className="rounded-xl bg-[#111B21] border border-[#222E35] px-3.5 py-3">
          <p className="text-xs text-[#8696A0]">Replied / Warm</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#F59E0B] mt-0.5">
            {metrics.warm}
          </p>
        </div>
        <div className="rounded-xl bg-[#111B21] border border-[#222E35] px-3.5 py-3">
          <p className="text-xs text-[#8696A0]">Hot (Call Now)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#F25C54] mt-0.5">
            {metrics.hot}
          </p>
        </div>
        <div className="rounded-xl bg-[#111B21] border border-[#222E35] px-3.5 py-3">
          <p className="text-xs text-[#8696A0]">Closed (Won)</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#00A884] mt-0.5">
            {metrics.closed}
          </p>
        </div>
        <div className="rounded-xl bg-[#111B21] border border-[#222E35] px-3.5 py-3 col-span-2 sm:col-span-1">
          <p className="text-xs text-[#8696A0]">DNC</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#8696A0] mt-0.5">
            {metrics.dnc}
          </p>
        </div>
      </div>

      {/* Inline Demo Data Notice */}
      {hasDemoLeads && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#182229] border border-[#222E35] px-4 py-3">
          <div className="flex items-start gap-2.5 text-xs text-[#8696A0] leading-relaxed">
            <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>
              Sample rows use strictly fake demo numbers (<span className="font-mono text-[#E9EDEF]">+919000000001</span> to{' '}
              <span className="font-mono text-[#E9EDEF]">+919000000005</span>). Clear them anytime before adding real prospects.
            </span>
          </div>
          <button
            type="button"
            disabled={clearingDemo}
            onClick={() => void onClearDemo()}
            className="min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F25C54]/40 text-xs font-medium text-[#F25C54] hover:bg-[#F25C54]/10 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {clearingDemo ? 'Clearing...' : 'Clear Demo Data'}
          </button>
        </div>
      )}

      {/* Toolbar: Search + Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8696A0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, type, city, or +91 number..."
            className="w-full min-h-[44px] rounded-xl bg-[#111B21] border border-[#222E35] pl-10 pr-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/70"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={leads.length === 0}
            className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#222E35] bg-[#111B21] text-sm font-medium text-[#E9EDEF] hover:bg-[#182229] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="min-h-[44px] flex-1 sm:flex-initial px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Filter Segmented Controls */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {(['All', ...LEAD_STATUSES] as StatusFilter[]).map((item) => {
          const count = item === 'All' ? leads.length : leads.filter((l) => l.status === item).length;
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#00A884]/15 border-[#00A884]/50 text-[#00A884]'
                  : 'bg-[#111B21] border-[#222E35] text-[#8696A0] hover:text-[#E9EDEF]'
              }`}
            >
              <span>{item}</span>
              <span className="font-mono tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Leads List */}
      <div className="rounded-2xl bg-[#111B21] border border-[#222E35] divide-y divide-[#222E35] overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-16 rounded-xl bg-[#182229] animate-pulse" />
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#E9EDEF]">
              {leads.length === 0 ? 'No leads added yet' : 'No leads match your filter'}
            </p>
            <p className="text-xs text-[#8696A0] max-w-sm mx-auto">
              {leads.length === 0
                ? 'Add your first 10–15 local business prospects in Varanasi or load the 5 fake demo leads to test the workflow.'
                : 'Try clearing the search query or selecting another status tab.'}
            </p>
            {leads.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c]"
                >
                  <Plus className="w-4 h-4" />
                  Add First Lead
                </button>
                <button
                  type="button"
                  disabled={seedingDemo}
                  onClick={() => void onLoadDemo()}
                  className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#222E35] bg-[#182229] text-sm font-medium text-[#E9EDEF] hover:bg-[#202C33] disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 text-[#00A884]" />
                  {seedingDemo ? 'Loading...' : 'Load 5 Demo Leads'}
                </button>
              </div>
            )}
          </div>
        ) : (
          filteredLeads.map((lead) => {
            const isDnc = lead.status === 'DNC';
            return (
              <div
                key={lead.id}
                className="p-4 hover:bg-[#182229]/60 transition-colors flex flex-col lg:flex-row lg:items-center gap-3"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onOpenChat(lead.id)}
                      className="text-left text-[15px] font-semibold text-[#E9EDEF] hover:text-[#00A884] transition-colors truncate"
                    >
                      {lead.name}
                    </button>
                    <span className={`text-xs font-semibold ${statusTextColor(lead.status)}`}>
                      {lead.status === 'Hot' ? 'Hot · Call Now' : lead.status}
                    </span>
                  </div>

                  <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#8696A0]">
                    <span>{lead.business_type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lead.city}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#E9EDEF]/85">{lead.phone_e164}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lead.source}</span>
                    {lead.last_message_at && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatShortTime(lead.last_message_at)}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs pt-0.5">
                    {lead.consent_checked ? (
                      <span className="inline-flex items-center gap-1 text-[#00A884]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Opt-in confirmed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                        <AlertCircle className="w-3.5 h-3.5" /> Opt-in pending
                      </span>
                    )}
                    {lead.ai_summary && (
                      <span className="text-[#8696A0] truncate max-w-xl">{lead.ai_summary}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center flex-wrap gap-2 shrink-0">
                  {lead.status === 'Hot' && (
                    <a
                      href={`tel:${lead.phone_e164}`}
                      className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F25C54] text-[#0B141A] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4" />
                      Call Now
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={isDnc}
                    onClick={() => onOpenFirstMessage(lead)}
                    title={isDnc ? 'Outbound blocked for DNC leads' : 'Generate safe first WhatsApp message'}
                    className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#222E35] bg-[#182229] text-xs font-medium text-[#E9EDEF] hover:bg-[#202C33] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    {isDnc ? <ShieldBan className="w-4 h-4 text-[#8696A0]" /> : <Send className="w-4 h-4 text-[#00A884]" />}
                    First Message
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(lead.id)}
                    className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00A884]/15 border border-[#00A884]/40 text-xs font-semibold text-[#00A884] hover:bg-[#00A884]/25 transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="w-4 h-4" />
                    AI Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteLead(lead)}
                    aria-label={`Delete ${lead.name}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#222E35] text-[#8696A0] hover:text-[#F25C54] hover:border-[#F25C54]/40 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
