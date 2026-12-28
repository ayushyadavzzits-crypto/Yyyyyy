import type {
  AiReplyResult,
  FirstMessageOption,
  LeadRecord,
  MessageRecord,
  SettingsRecord,
  WhatsAppSandboxStatus,
} from '../shared/schema';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new Error(`Request failed (${res.status})`);
  }
  if (!res.ok) {
    const errMsg =
      typeof body === 'object' && body !== null && 'error' in body && typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : typeof body === 'object' && body !== null && 'message' in body && typeof (body as { message: unknown }).message === 'string'
          ? (body as { message: string }).message
          : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return body as T;
}

export async function generateFirstMessages(
  lead: LeadRecord,
  settings: SettingsRecord,
): Promise<FirstMessageOption[]> {
  const res = await fetch('/api/ai/first-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lead: {
        name: lead.name,
        business_type: lead.business_type,
        city: lead.city,
        status: lead.status,
        notes: lead.notes,
        ai_summary: lead.ai_summary,
        hot_reason: lead.hot_reason,
      },
      settings: {
        agency_name: settings.agency_name,
        founder_name: settings.founder_name,
        default_demo_url: settings.default_demo_url,
        ai_tone: settings.ai_tone,
      },
    }),
  });
  const data = await parseJsonOrThrow<{ options: FirstMessageOption[] }>(res);
  return data.options;
}

export async function draftSalesReply(
  lead: LeadRecord,
  settings: SettingsRecord,
  clientMessage: string,
  history: MessageRecord[],
): Promise<AiReplyResult> {
  const res = await fetch('/api/ai/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lead: {
        name: lead.name,
        business_type: lead.business_type,
        city: lead.city,
        status: lead.status,
        notes: lead.notes,
        ai_summary: lead.ai_summary,
        hot_reason: lead.hot_reason,
      },
      settings: {
        agency_name: settings.agency_name,
        founder_name: settings.founder_name,
        default_demo_url: settings.default_demo_url,
        ai_tone: settings.ai_tone,
      },
      client_message: clientMessage,
      history: history.slice(-12).map((m) => ({ sender: m.sender, content: m.content })),
    }),
  });
  return parseJsonOrThrow<AiReplyResult>(res);
}

export async function generateCallScript(
  lead: LeadRecord,
  settings: SettingsRecord,
): Promise<string[]> {
  const res = await fetch('/api/ai/call-script', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lead: {
        name: lead.name,
        business_type: lead.business_type,
        city: lead.city,
        status: lead.status,
        notes: lead.notes,
        ai_summary: lead.ai_summary,
        hot_reason: lead.hot_reason,
      },
      settings: {
        agency_name: settings.agency_name,
        founder_name: settings.founder_name,
        default_demo_url: settings.default_demo_url,
        ai_tone: settings.ai_tone,
      },
    }),
  });
  const data = await parseJsonOrThrow<{ lines: string[] }>(res);
  return data.lines;
}

export async function fetchWhatsAppStatus(): Promise<WhatsAppSandboxStatus> {
  const res = await fetch('/api/whatsapp/status');
  return parseJsonOrThrow<WhatsAppSandboxStatus>(res);
}

export async function testWhatsAppSandboxSend(to: string, message: string) {
  const res = await fetch('/api/whatsapp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, message }),
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}
