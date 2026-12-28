import type { Language, LeadStatus, MessageSender } from '../shared/schema';
import { addMessage, createLead } from './firebase';

interface DemoSeedItem {
  id: string;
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
  messages: Array<{ sender: MessageSender; content: string; language: Language }>;
}

export const DEMO_LEADS: DemoSeedItem[] = [
  {
    id: 'demo_power_zone_gym',
    name: 'Demo - Power Zone Gym',
    business_type: 'Gym',
    city: 'Varanasi',
    phone_e164: '+919000000001',
    status: 'Warm',
    source: 'Instagram DM',
    consent_checked: true,
    notes: 'Follows local fitness pages in Sigra. Interested in WhatsApp trial bookings.',
    ai_summary: 'Asked for examples of gym websites with WhatsApp trial booking button.',
    hot_reason: '',
    messages: [
      {
        sender: 'sent_by_ayush',
        content:
          'Namaste bhai! Main Ayush Yadav, Vortex Creativity (Varanasi) se. Power Zone Gym ke liye ek mobile-friendly website with WhatsApp trial booking se local inquiries easily aa sakti hain. Kya main recent work preview bhejun?',
        language: 'hinglish',
      },
      {
        sender: 'client',
        content: 'Haan bhai, ek baar sample dikha do kaise dikhta hai.',
        language: 'hinglish',
      },
    ],
  },
  {
    id: 'demo_aura_salon_studio',
    name: 'Demo - Aura Salon Studio',
    business_type: 'Salon',
    city: 'Varanasi',
    phone_e164: '+919000000002',
    status: 'Hot',
    source: 'Referral',
    consent_checked: true,
    notes: 'Unisex salon in Lanka. Wants bridal packages & appointment WhatsApp flow.',
    ai_summary: 'Asked about final pricing and requested a quick call tomorrow to discuss scope.',
    hot_reason: 'Asked for website charge and asked Ayush to call to finalize scope.',
    messages: [
      {
        sender: 'sent_by_ayush',
        content:
          'Namaste ji! Ayush Yadav, Vortex Creativity se. Aura Salon Studio ke bridal packages aur appointment booking ko WhatsApp website se manage karna kaafi clean ho jata hai. Kya hum 2 minute baat kar sakte hain?',
        language: 'hinglish',
      },
      {
        sender: 'client',
        content: 'Kitna charge hoga? Kal sham ko call karo, details discuss karte hain.',
        language: 'hinglish',
      },
    ],
  },
  {
    id: 'demo_roast_brew_cafe',
    name: 'Demo - Roast & Brew Cafe',
    business_type: 'Cafe',
    city: 'Varanasi',
    phone_e164: '+919000000003',
    status: 'New',
    source: 'Walk-in',
    consent_checked: true,
    notes: 'Specialty coffee shop near Assi Ghat. Needs mobile menu + Google Map link.',
    ai_summary: '',
    hot_reason: '',
    messages: [],
  },
  {
    id: 'demo_safedrive_school',
    name: 'Demo - SafeDrive School',
    business_type: 'Driving School',
    city: 'Varanasi',
    phone_e164: '+919000000004',
    status: 'New',
    source: 'Demo Form',
    consent_checked: false,
    notes: 'Pending explicit WhatsApp opt-in confirmation.',
    ai_summary: '',
    hot_reason: '',
    messages: [],
  },
  {
    id: 'demo_careplus_dental',
    name: 'Demo - CarePlus Dental',
    business_type: 'Clinic',
    city: 'Varanasi',
    phone_e164: '+919000000005',
    status: 'DNC',
    source: 'Google Maps',
    consent_checked: false,
    notes: 'Requested no follow-up WhatsApp messages.',
    ai_summary: 'Client opted out and requested no further WhatsApp messages.',
    hot_reason: '',
    messages: [
      {
        sender: 'client',
        content: 'Please stop, abhi website ki zarurat nahi hai. Msg mat bhejo.',
        language: 'hinglish',
      },
    ],
  },
];

export async function seedDemoLeadsForUser(uid: string): Promise<void> {
  for (const item of DEMO_LEADS) {
    const leadId = await createLead(uid, {
      id: item.id,
      name: item.name,
      business_type: item.business_type,
      city: item.city,
      phone_e164: item.phone_e164,
      status: item.status,
      source: item.source,
      consent_checked: item.consent_checked,
      notes: item.notes,
      ai_summary: item.ai_summary,
      hot_reason: item.hot_reason,
      ai_paused: false,
      is_demo: true,
    });
    for (const msg of item.messages) {
      await addMessage(uid, leadId, msg);
    }
  }
}
