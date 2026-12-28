import { useEffect, useState } from 'react';
import { Save, ShieldCheck, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import {
  AI_TONES,
  WHATSAPP_GRAPH_VERSION,
  type AiTone,
  type SettingsRecord,
  type WhatsAppSandboxStatus,
  type WorkspaceMode,
} from '../shared/schema';
import { fetchWhatsAppStatus, testWhatsAppSandboxSend } from '../lib/api';

interface ApiRulesTabProps {
  settings: SettingsRecord;
  onSaveSettings: (patch: Omit<SettingsRecord, 'owner_id' | 'updated_at'>) => Promise<void>;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export function ApiRulesTab({ settings, onSaveSettings, onNotify }: ApiRulesTabProps) {
  const [agencyName, setAgencyName] = useState(settings.agency_name);
  const [founderName, setFounderName] = useState(settings.founder_name);
  const [demoUrl, setDemoUrl] = useState(settings.default_demo_url);
  const [aiTone, setAiTone] = useState<AiTone>(settings.ai_tone);
  const [mode, setMode] = useState<WorkspaceMode>(settings.mode);
  const [template, setTemplate] = useState(settings.outreach_template);
  const [saving, setSaving] = useState(false);

  const [waStatus, setWaStatus] = useState<WhatsAppSandboxStatus | null>(null);
  const [testingSandbox, setTestingSandbox] = useState(false);
  const [sandboxTestOutput, setSandboxTestOutput] = useState<string | null>(null);

  useEffect(() => {
    setAgencyName(settings.agency_name);
    setFounderName(settings.founder_name);
    setDemoUrl(settings.default_demo_url);
    setAiTone(settings.ai_tone);
    setMode(settings.mode);
    setTemplate(settings.outreach_template);
  }, [settings]);

  useEffect(() => {
    fetchWhatsAppStatus()
      .then(setWaStatus)
      .catch(() => setWaStatus(null));
  }, []);

  const previewText = template
    .replace(/\{\{1\}\}/g, 'Aura Salon Studio')
    .replace(/\{\{2\}\}/g, 'Salon');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        agency_name: agencyName.trim() || 'Vortex Creativity',
        founder_name: founderName.trim() || 'Ayush Yadav',
        default_demo_url: demoUrl.trim(),
        ai_tone: aiTone,
        mode,
        whatsapp_graph_version: WHATSAPP_GRAPH_VERSION,
        outreach_template: template.trim(),
        demo_seeded: settings.demo_seeded,
      });
      onNotify('success', 'Agency rules and template settings saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestSandbox = async () => {
    setTestingSandbox(true);
    setSandboxTestOutput(null);
    try {
      const result = await testWhatsAppSandboxSend('+919000000001', previewText.slice(0, 200));
      setSandboxTestOutput(
        `HTTP ${result.status}: ${result.data?.status ?? result.data?.message ?? 'Response received'}`,
      );
    } catch (err) {
      setSandboxTestOutput(err instanceof Error ? err.message : 'Sandbox request failed');
    } finally {
      setTestingSandbox(false);
    }
  };

  const envVars: Array<{ name: keyof WhatsAppSandboxStatus['configuredVars']; desc: string }> = [
    { name: 'WHATSAPP_ACCESS_TOKEN', desc: 'Meta System User permanent token' },
    { name: 'WHATSAPP_PHONE_NUMBER_ID', desc: 'WhatsApp Business phone number ID' },
    { name: 'WHATSAPP_VERIFY_TOKEN', desc: 'Webhook challenge verification string' },
    { name: 'WHATSAPP_APP_SECRET', desc: 'Optional HMAC signature verification secret' },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Honest Mode Banner */}
      <div className="rounded-2xl bg-[#111B21] border border-[#222E35] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#E9EDEF]">
            Operating Mode &amp; Cloud API Status
          </h2>
          <p className="text-xs text-[#8696A0]">
            Hybrid Mode sends safely via official WhatsApp deep-links (`wa.me`). Background sending never fakes delivery.
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap shrink-0 ${
            waStatus?.connected
              ? 'border-[#00A884]/45 bg-[#00A884]/15 text-[#00A884]'
              : 'border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#F59E0B]'
          }`}
        >
          {waStatus?.statusLabel ?? 'Not Connected — Sandbox Mode'}
        </span>
      </div>

      {/* Agency Profile & Mode Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-[#111B21] border border-[#222E35] p-5 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="agency-name" className="block text-xs font-medium text-[#8696A0] mb-1.5">
              Agency Name
            </label>
            <input
              id="agency-name"
              type="text"
              maxLength={100}
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
            />
          </div>
          <div>
            <label htmlFor="founder-name" className="block text-xs font-medium text-[#8696A0] mb-1.5">
              Founder Name
            </label>
            <input
              id="founder-name"
              type="text"
              maxLength={100}
              value={founderName}
              onChange={(e) => setFounderName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="demo-url" className="block text-xs font-medium text-[#8696A0] mb-1.5">
              Default Portfolio / Past-Work URL (optional)
            </label>
            <input
              id="demo-url"
              type="url"
              maxLength={300}
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder="https://vortexcreativity.in"
              className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF] placeholder:text-[#8696A0]/50"
            />
          </div>
          <div>
            <label htmlFor="ai-tone" className="block text-xs font-medium text-[#8696A0] mb-1.5">
              AI Reply Tone
            </label>
            <select
              id="ai-tone"
              value={aiTone}
              onChange={(e) => setAiTone(e.target.value as AiTone)}
              className="w-full min-h-[44px] rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 text-sm text-[#E9EDEF]"
            >
              {AI_TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#8696A0] mb-2">Workspace Mode</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('hybrid')}
              className={`min-h-[44px] text-left rounded-xl border p-3.5 transition-colors ${
                mode === 'hybrid'
                  ? 'border-[#00A884]/60 bg-[#00A884]/10'
                  : 'border-[#222E35] bg-[#0B141A] hover:bg-[#182229]'
              }`}
            >
              <p className="text-sm font-semibold text-[#E9EDEF]">Hybrid Mode (Live Today)</p>
              <p className="text-xs text-[#8696A0] mt-0.5">
                Official wa.me deep-links, AI drafting, manual reply paste, 1-click tel: calling.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMode('sandbox_api')}
              className={`min-h-[44px] text-left rounded-xl border p-3.5 transition-colors ${
                mode === 'sandbox_api'
                  ? 'border-[#F59E0B]/60 bg-[#F59E0B]/10'
                  : 'border-[#222E35] bg-[#0B141A] hover:bg-[#182229]'
              }`}
            >
              <p className="text-sm font-semibold text-[#E9EDEF]">Cloud API Sandbox (Ready to Connect)</p>
              <p className="text-xs text-[#8696A0] mt-0.5">
                Server-side scaffold for Meta Graph API {WHATSAPP_GRAPH_VERSION}.
              </p>
            </button>
          </div>
        </div>

        {/* Template Editor + Live Preview */}
        <div className="space-y-3 pt-2 border-t border-[#222E35]">
          <div>
            <label htmlFor="wa-template" className="block text-xs font-medium text-[#8696A0] mb-1.5">
              Meta WhatsApp Cloud API Outreach Template (supports {'{{1}}'} Name, {'{{2}}'} Business Type)
            </label>
            <textarea
              id="wa-template"
              rows={4}
              maxLength={1024}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 py-2.5 text-sm text-[#E9EDEF] leading-relaxed resize-y"
            />
          </div>

          <div className="rounded-xl bg-[#005C4B]/30 border border-[#00A884]/30 p-3.5 space-y-1">
            <p className="text-[11px] font-medium text-[#00A884]">
              Live Preview (with Aura Salon Studio · Salon)
            </p>
            <p className="text-sm text-[#E9EDEF] leading-relaxed whitespace-pre-wrap">{previewText}</p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A884] text-[#0B141A] text-sm font-semibold hover:bg-[#06cf9c] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Strict AI Sales Rules Summary */}
      <div className="rounded-2xl bg-[#111B21] border border-[#222E35] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#E9EDEF]">
          <ShieldCheck className="w-4 h-4 text-[#00A884]" />
          Built-in Server-Side AI Sales Rules
        </div>
        <ul className="space-y-2 text-xs text-[#8696A0] leading-relaxed list-disc list-inside">
          <li><strong className="text-[#E9EDEF]">No Free Work:</strong> Politely declines free websites or free full custom demos; offers past-work link preview instead.</li>
          <li><strong className="text-[#E9EDEF]">No Price Guessing:</strong> Never invents rupee amounts, discounts, or dates; asks 1-page vs multi-page and flags Hot for a closing call.</li>
          <li><strong className="text-[#E9EDEF]">No Fake Guarantees:</strong> Never promises doubled customers, fake reviews, or fabricated metrics.</li>
          <li><strong className="text-[#E9EDEF]">Hot Trigger:</strong> Automatically flags Hot when client asks final price, timeline, payment details, or requests a call.</li>
          <li><strong className="text-[#E9EDEF]">Opt-Out Guard:</strong> Immediately sets DNC on phrases like STOP, mat bhejo, dnd, or unsubscribe and blocks outbound actions.</li>
        </ul>
      </div>

      {/* Meta Cloud API Sandbox Scaffold Docs */}
      <div className="rounded-2xl bg-[#111B21] border border-[#222E35] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#E9EDEF]">Meta Cloud API Server Scaffold</h3>
            <p className="text-xs text-[#8696A0] mt-0.5">
              Graph API constant: <span className="font-mono text-[#E9EDEF]">WHATSAPP_GRAPH_VERSION = &quot;{WHATSAPP_GRAPH_VERSION}&quot;</span>
            </p>
          </div>
          <button
            type="button"
            disabled={testingSandbox}
            onClick={() => void handleTestSandbox()}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#222E35] bg-[#182229] text-xs font-medium text-[#E9EDEF] hover:bg-[#202C33] disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {testingSandbox ? 'Testing...' : 'Test Sandbox Send'}
          </button>
        </div>

        {sandboxTestOutput && (
          <div className="rounded-xl bg-[#0B141A] border border-[#222E35] px-3.5 py-2.5 text-xs font-mono text-[#F59E0B]">
            {sandboxTestOutput}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
          <div className="rounded-xl bg-[#0B141A] border border-[#222E35] p-3">
            <span className="text-[#00A884] font-semibold">POST</span>{' '}
            <span className="text-[#E9EDEF]">/api/whatsapp/send</span>
            <p className="font-sans text-[#8696A0] mt-1">
              Honest 501 Sandbox response until server secrets are configured.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B141A] border border-[#222E35] p-3">
            <span className="text-[#53BDEB] font-semibold">GET / POST</span>{' '}
            <span className="text-[#E9EDEF]">/api/whatsapp/webhook</span>
            <p className="font-sans text-[#8696A0] mt-1">
              Timing-safe challenge verification &amp; optional HMAC signature check.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#222E35] rounded-xl border border-[#222E35] bg-[#0B141A] overflow-hidden">
          {envVars.map((env) => {
            const configured = waStatus?.configuredVars?.[env.name] ?? false;
            return (
              <div key={env.name} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#E9EDEF] truncate">{env.name}</p>
                  <p className="text-[11px] text-[#8696A0]">{env.desc}</p>
                </div>
                <span className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${configured ? 'text-[#00A884]' : 'text-[#8696A0]'}`}>
                  {configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                  {configured ? 'Set in env' : 'Not set'}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-[#8696A0]">
          Tokens are never entered or stored in browser storage. Configure them strictly in server environment secrets when upgrading from Hybrid Mode.
        </p>
      </div>
    </div>
  );
}
