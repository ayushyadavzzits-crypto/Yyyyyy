import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  INDIAN_E164_REGEX,
  WHATSAPP_GRAPH_VERSION,
  detectOptOutPhrase,
  phoneToWaDigits,
} from './src/shared/schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSalesSystemInstruction(agencyName: string, founderName: string, demoUrl: string, aiTone: string): string {
  const safeDemoLine = demoUrl.trim()
    ? `Available past-work link preview to offer when relevant: ${demoUrl.trim()}`
    : 'No portfolio URL is saved yet — offer to share a quick link preview of past work once they reply.';

  return [
    `You are the WhatsApp sales assistant for ${agencyName} (founder: ${founderName}, based in Varanasi, India), selling custom mobile-friendly websites with direct WhatsApp booking to local Indian businesses.`,
    `Tone: ${aiTone}. Natural, respectful, confident, warm local business feel. Never robotic, pushy, or spammy.`,
    `Reply length: SHORT WhatsApp message — strictly 2 to 4 short lines maximum. Match the client's exact language (Hindi in Devanagari, Hinglish in Roman script, or English). Ask at most 1 to 2 short questions per reply.`,
    safeDemoLine,
    '',
    'STRICT NON-NEGOTIABLE RULES:',
    '1. NO FREE WORK: If the client asks for a free website or a free full custom demo before paying, politely decline and explain that every website is custom-designed from scratch; offer to share a link preview of past work instead.',
    '2. NO PRICE GUESSING: Never invent rupee amounts, ranges, discounts, or exact delivery dates. If asked for price/cost/charge/budget, ask whether they need a simple 1-page website (info + WhatsApp booking) or a multi-page/store site, then ALWAYS set recommended_status: "Hot" and should_call_now: true so the founder confirms final pricing on a quick call.',
    '3. NO FAKE GUARANTEES: Never promise "100% double customers", guaranteed sales, fake reviews, or fabricated stats.',
    '4. HOT TRIGGER: Set recommended_status: "Hot" and should_call_now: true whenever the client asks final price, timeline, payment details, or says phrases like "call me", "baat karte hain", "kal call karo", or "ok bana do".',
    '5. OPT-OUT: If the client refuses or says stop / mat bhejo / don\'t message / dnd / not interested / unsubscribe, set recommended_status: "DNC", should_call_now: false, apologize briefly, and confirm no more messages will be sent.',
    '6. Keep hot_reason empty string unless recommended_status is "Hot".',
    '7. Write short_summary in 1 concise sentence (max 25 words) capturing what the client wants or said.',
  ].join('\n');
}

function getWhatsAppConfigStatus() {
  const accessToken = Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim());
  const phoneNumberId = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim());
  const verifyToken = Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim());
  const appSecret = Boolean(process.env.WHATSAPP_APP_SECRET?.trim());
  const connected = accessToken && phoneNumberId;

  return {
    connected,
    graphVersion: WHATSAPP_GRAPH_VERSION,
    statusLabel: connected ? 'Connected — Live Cloud API' : 'Not Connected — Sandbox Mode',
    configuredVars: {
      WHATSAPP_ACCESS_TOKEN: accessToken,
      WHATSAPP_PHONE_NUMBER_ID: phoneNumberId,
      WHATSAPP_VERIFY_TOKEN: verifyToken,
      WHATSAPP_APP_SECRET: appSecret,
    },
  };
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (/GEMINI_API_KEY is not configured/i.test(raw)) {
    return { status: 503, message: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.' };
  }
  if (/PERMISSION_DENIED|API_KEY_INVALID|403/i.test(raw)) {
    return { status: 403, message: 'Gemini API key error. Please verify your key in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return { status: 429, message: 'Gemini API rate limit reached. Please wait a moment and try again.' };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return { status: 502, message: 'Configured AI model was not found. Please retry.' };
  }
  return { status: 500, message: raw || 'AI request failed. Please try again.' };
}

const SettingsPayloadSchema = z.object({
  agency_name: z.string().min(1).max(100).default('Vortex Creativity'),
  founder_name: z.string().min(1).max(100).default('Ayush Yadav'),
  default_demo_url: z.string().max(300).default(''),
  ai_tone: z.enum(['friendly-professional', 'warm-local', 'crisp-direct']).default('friendly-professional'),
});

const LeadPayloadSchema = z.object({
  name: z.string().min(1).max(120),
  business_type: z.string().min(1).max(80),
  city: z.string().min(1).max(80),
  status: z.enum(['New', 'Warm', 'Hot', 'Closed', 'DNC']),
  notes: z.string().max(1000).default(''),
  ai_summary: z.string().max(600).default(''),
  hot_reason: z.string().max(300).default(''),
});

const FirstMessageRequestSchema = z.object({
  lead: LeadPayloadSchema,
  settings: SettingsPayloadSchema,
});

const ReplyRequestSchema = z.object({
  lead: LeadPayloadSchema,
  settings: SettingsPayloadSchema,
  client_message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        sender: z.enum(['client', 'ai_draft', 'sent_by_ayush']),
        content: z.string().max(2000),
      }),
    )
    .max(20)
    .default([]),
});

const CallScriptRequestSchema = z.object({
  lead: LeadPayloadSchema,
  settings: SettingsPayloadSchema,
});

const WhatsAppSendSchema = z.object({
  to: z.string().regex(INDIAN_E164_REGEX, 'Phone number must be valid Indian E.164 (+91XXXXXXXXXX)'),
  message: z.string().min(1).max(2000),
  template_name: z.string().max(100).optional(),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  // Health & honest WhatsApp status
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, graphVersion: WHATSAPP_GRAPH_VERSION });
  });

  app.get('/api/whatsapp/status', (_req: Request, res: Response) => {
    res.json(getWhatsAppConfigStatus());
  });

  // 1. Generate 2 safe Hinglish/Hindi first outreach options
  app.post('/api/ai/first-message', async (req: Request, res: Response) => {
    const parsed = FirstMessageRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload', details: parsed.error.flatten() });
      return;
    }

    const { lead, settings } = parsed.data;
    if (lead.status === 'DNC') {
      res.status(403).json({ error: 'Lead is marked Do Not Contact (DNC). Outreach is blocked.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const systemInstruction = buildSalesSystemInstruction(
        settings.agency_name,
        settings.founder_name,
        settings.default_demo_url,
        settings.ai_tone,
      );

      const prompt = [
        'Generate exactly 2 short, respectful first-outreach WhatsApp messages for this local business prospect:',
        `- Business / Contact Name: ${lead.name}`,
        `- Business Type: ${lead.business_type}`,
        `- City: ${lead.city}`,
        lead.notes ? `- Context Notes: ${lead.notes}` : '',
        '',
        'Option 1: Natural Hinglish (Roman script, crisp, warm, friendly).',
        'Option 2: Natural Hindi (Devanagari script, respectful "Aap" tone).',
        'Explain clearly how a clean mobile-friendly website with WhatsApp booking helps local customers discover and reach them easily.',
        'Do NOT mention prices, discounts, free demos, or fake guarantees. Max 3-4 short lines each. End with 1 light question asking permission to share a quick link preview of past work.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              options: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    language: { type: 'string', enum: ['hinglish', 'hindi', 'english'] },
                    message: { type: 'string' },
                  },
                  required: ['label', 'language', 'message'],
                },
              },
            },
            required: ['options'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty response. Please try again.' });
        return;
      }

      const data = JSON.parse(rawText) as {
        options?: Array<{ label: string; language: 'hinglish' | 'hindi' | 'english'; message: string }>;
      };

      if (!Array.isArray(data.options) || data.options.length === 0) {
        res.status(502).json({ error: 'AI response did not include outreach options.' });
        return;
      }

      res.json({ options: data.options.slice(0, 2) });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 2. Draft smart reply + structured JSON classification
  app.post('/api/ai/reply', async (req: Request, res: Response) => {
    const parsed = ReplyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload', details: parsed.error.flatten() });
      return;
    }

    const { lead, settings, client_message, history } = parsed.data;
    if (lead.status === 'DNC') {
      res.status(403).json({ error: 'Lead is marked Do Not Contact (DNC). Replies are blocked.' });
      return;
    }

    // Deterministic opt-out safety guard before calling AI
    if (detectOptOutPhrase(client_message)) {
      res.json({
        reply: 'Maaf kijiye, koi pareshani hui toh. Aapka number humne Do Not Contact list mein daal diya hai — ab hum aapko koi aur message nahi bhejenge. Shubhkamnayein!',
        detected_language: 'hinglish',
        recommended_status: 'DNC',
        hot_reason: '',
        short_summary: 'Client opted out and requested no further WhatsApp messages.',
        should_call_now: false,
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const systemInstruction = buildSalesSystemInstruction(
        settings.agency_name,
        settings.founder_name,
        settings.default_demo_url,
        settings.ai_tone,
      );

      const historyText = history
        .slice(-10)
        .map((m) => `${m.sender === 'client' ? 'CLIENT' : m.sender === 'ai_draft' ? 'DRAFT' : 'AYUSH'}: ${m.content}`)
        .join('\n');

      const prompt = [
        `Lead Info: ${lead.name} (${lead.business_type}, ${lead.city}), current status: ${lead.status}.`,
        lead.notes ? `Notes: ${lead.notes}` : '',
        historyText ? `\nRecent conversation:\n${historyText}` : '',
        `\nLatest CLIENT message to reply to:\n"${client_message}"`,
        '',
        'Draft the next WhatsApp reply as STRICT JSON following all agency rules.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              detected_language: { type: 'string', enum: ['hinglish', 'hindi', 'english'] },
              recommended_status: { type: 'string', enum: ['New', 'Warm', 'Hot', 'DNC'] },
              hot_reason: { type: 'string' },
              short_summary: { type: 'string' },
              should_call_now: { type: 'boolean' },
            },
            required: [
              'reply',
              'detected_language',
              'recommended_status',
              'hot_reason',
              'short_summary',
              'should_call_now',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty reply. Please try again.' });
        return;
      }

      const result = JSON.parse(rawText);
      res.json(result);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 3. Generate 4-line Hindi/Hinglish closing call cheat-sheet for Hot leads
  app.post('/api/ai/call-script', async (req: Request, res: Response) => {
    const parsed = CallScriptRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload', details: parsed.error.flatten() });
      return;
    }

    const { lead, settings } = parsed.data;
    try {
      const ai = getGeminiClient();
      const systemInstruction = buildSalesSystemInstruction(
        settings.agency_name,
        settings.founder_name,
        settings.default_demo_url,
        settings.ai_tone,
      );

      const prompt = [
        `Create a concise 4-line Hindi/Hinglish phone closing call cheat-sheet for ${settings.founder_name} calling this Hot lead:`,
        `- Business: ${lead.name} (${lead.business_type}, ${lead.city})`,
        lead.hot_reason ? `- Hot Reason: ${lead.hot_reason}` : '',
        lead.ai_summary ? `- Chat Summary: ${lead.ai_summary}` : '',
        lead.notes ? `- Notes: ${lead.notes}` : '',
        '',
        'Return exactly 4 short spoken lines covering: (1) Opening & reference, (2) Quick requirement question (1-page vs multi-page), (3) Trust / past work preview offer, (4) Clear next step to confirm scope & quote. Do NOT invent rupee amounts, discounts, or fake guarantees.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              lines: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['lines'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty call script.' });
        return;
      }
      const parsedOut = JSON.parse(rawText) as { lines?: string[] };
      res.json({ lines: Array.isArray(parsedOut.lines) ? parsedOut.lines.slice(0, 4) : [] });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 4. Meta WhatsApp Business Cloud API Sandbox Scaffold: Send
  app.post('/api/whatsapp/send', async (req: Request, res: Response) => {
    const parsed = WhatsAppSendSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid WhatsApp send request', details: parsed.error.flatten() });
      return;
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

    if (!accessToken || !phoneNumberId) {
      res.status(501).json({
        ok: false,
        mode: 'sandbox_api',
        graphVersion: WHATSAPP_GRAPH_VERSION,
        status: 'Not Connected — Sandbox Mode',
        message:
          'Server-side credentials (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID) are not configured. Use Hybrid Mode deep-links (wa.me) to send safely today.',
      });
      return;
    }

    try {
      const endpoint = `https://graph.facebook.com/${WHATSAPP_GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phoneToWaDigits(parsed.data.to),
          type: 'text',
          text: { body: parsed.data.message },
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        res.status(response.status).json({ ok: false, graphVersion: WHATSAPP_GRAPH_VERSION, error: payload });
        return;
      }

      res.json({ ok: true, graphVersion: WHATSAPP_GRAPH_VERSION, result: payload });
    } catch (error) {
      res.status(502).json({
        ok: false,
        graphVersion: WHATSAPP_GRAPH_VERSION,
        error: error instanceof Error ? error.message : 'Failed to reach Meta Graph API.',
      });
    }
  });

  // 5. Meta WhatsApp Webhook Verification (GET)
  app.get('/api/whatsapp/webhook', (req: Request, res: Response) => {
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const token = typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';
    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim() || '';

    if (!expectedToken) {
      res.status(503).json({
        ok: false,
        status: 'Not Connected — Sandbox Mode',
        message: 'WHATSAPP_VERIFY_TOKEN is not configured on the server.',
      });
      return;
    }

    if (mode === 'subscribe' && safeTimingEqual(token, expectedToken)) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }

    res.status(403).send('Verification failed');
  });

  // 6. Meta WhatsApp Webhook Receiver (POST)
  app.post('/api/whatsapp/webhook', (req: Request, res: Response) => {
    const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
    if (appSecret) {
      const signature = req.get('x-hub-signature-256') || '';
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
      if (!rawBody || !signature.startsWith('sha256=')) {
        res.status(401).json({ ok: false, error: 'Missing webhook signature' });
        return;
      }
      const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
      if (!safeTimingEqual(signature, expected)) {
        res.status(401).json({ ok: false, error: 'Invalid webhook signature' });
        return;
      }
    }

    const entryCount = Array.isArray(req.body?.entry) ? req.body.entry.length : 0;
    console.info(`[WhatsApp Webhook ${WHATSAPP_GRAPH_VERSION}] received ${entryCount} entry item(s)`);
    res.status(200).json({ received: true, graphVersion: WHATSAPP_GRAPH_VERSION });
  });

  // Mount Vite middleware in dev, or serve static dist in production
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`Vortex SalesDesk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
