export const WHATSAPP_GRAPH_VERSION = 'v27.0' as const;

export const LEAD_STATUSES = ['New', 'Warm', 'Hot', 'Closed', 'DNC'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const MESSAGE_SENDERS = ['client', 'ai_draft', 'sent_by_ayush'] as const;
export type MessageSender = (typeof MESSAGE_SENDERS)[number];

export const LANGUAGES = ['hinglish', 'hindi', 'english'] as const;
export type Language = (typeof LANGUAGES)[number];

export const AI_TONES = ['friendly-professional', 'warm-local', 'crisp-direct'] as const;
export type AiTone = (typeof AI_TONES)[number];

export const WORKSPACE_MODES = ['hybrid', 'sandbox_api'] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

export const BUSINESS_TYPE_PRESETS = [
  'Gym',
  'Salon',
  'Cafe',
  'Driving School',
  'Clinic',
  'Restaurant',
  'Coaching Class',
  'Real Estate',
  'Boutique',
] as const;

export const LEAD_SOURCES = [
  'Instagram DM',
  'Referral',
  'Walk-in',
  'Demo Form',
  'Google Maps',
  'Phone Call',
] as const;

// Verbatim blueprint constraints shared across frontend & rules
export const FIELD_LIMITS = {
  idMax: 128,
  nameMax: 120,
  businessTypeMax: 80,
  cityMax: 80,
  sourceMax: 60,
  notesMax: 1000,
  aiSummaryMax: 600,
  hotReasonMax: 300,
  messageContentMax: 2000,
  agencyNameMax: 100,
  founderNameMax: 100,
  demoUrlMax: 300,
  templateMax: 1024,
} as const;

export const INDIAN_E164_REGEX = /^\+91[6-9]\d{9}$/;
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const DEFAULT_OUTREACH_TEMPLATE =
  'Namaste {{1}} ji! Main Ayush Yadav, Vortex Creativity (Varanasi) se. Aapke {{2}} business ke liye ek clean mobile-friendly website with direct WhatsApp booking aapke local customers ka trust aur inquiries dono badha sakti hai. Kya main apne recent work ka quick link preview share kar sakta hoon?';

export const OPT_OUT_PATTERNS = [
  /\bstop\b/i,
  /\bdnd\b/i,
  /\bunsubscribe\b/i,
  /mat\s*bhejo/i,
  /msg\s*mat/i,
  /message\s*mat/i,
  /don'?t\s*(message|msg|text|contact|call)/i,
  /not\s*interested/i,
  /band\s*karo/i,
  /remove\s*(me|my\s*number)/i,
  /no\s*more\s*messages?/i,
  /nahi\s*chahiye/i,
];

export function detectOptOutPhrase(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  return OPT_OUT_PATTERNS.some((re) => re.test(cleaned));
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits[1])) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits[2])) {
    return `+${digits}`;
  }
  return null;
}

export function phoneToWaDigits(phoneE164: string): string {
  return phoneE164.replace(/\D/g, '');
}

export function buildWhatsAppDeepLink(phoneE164: string, text: string): string {
  const digits = phoneToWaDigits(phoneE164);
  const encoded = encodeURIComponent(text.trim());
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function safeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen);
}

export interface LeadRecord {
  id: string;
  owner_id: string;
  name: string;
  business_type: string;
  city: string;
  phone_e164: string;
  status: LeadStatus;
  source: string;
  consent_checked: boolean;
  notes: string;
  ai_summary: string;
  hot_reason: string;
  ai_paused: boolean;
  is_demo: boolean;
  last_message_at: Date | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface MessageRecord {
  id: string;
  owner_id: string;
  lead_id: string;
  sender: MessageSender;
  content: string;
  language: Language;
  created_at: Date | null;
}

export interface SettingsRecord {
  owner_id: string;
  agency_name: string;
  founder_name: string;
  default_demo_url: string;
  ai_tone: AiTone;
  mode: WorkspaceMode;
  whatsapp_graph_version: string;
  outreach_template: string;
  demo_seeded: boolean;
  updated_at: Date | null;
}

export interface AiReplyResult {
  reply: string;
  detected_language: Language;
  recommended_status: 'New' | 'Warm' | 'Hot' | 'DNC';
  hot_reason: string;
  short_summary: string;
  should_call_now: boolean;
}

export interface FirstMessageOption {
  label: string;
  language: Language;
  message: string;
}

export interface WhatsAppSandboxStatus {
  connected: boolean;
  graphVersion: string;
  statusLabel: string;
  configuredVars: {
    WHATSAPP_ACCESS_TOKEN: boolean;
    WHATSAPP_PHONE_NUMBER_ID: boolean;
    WHATSAPP_VERIFY_TOKEN: boolean;
    WHATSAPP_APP_SECRET: boolean;
  };
}
