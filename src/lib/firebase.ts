import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_OUTREACH_TEMPLATE,
  FIELD_LIMITS,
  WHATSAPP_GRAPH_VERSION,
  truncate,
  type AiTone,
  type Language,
  type LeadRecord,
  type LeadStatus,
  type MessageRecord,
  type MessageSender,
  type SettingsRecord,
  type WorkspaceMode,
} from '../shared/schema';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export function defaultSettings(uid: string): SettingsRecord {
  return {
    owner_id: uid,
    agency_name: 'Vortex Creativity',
    founder_name: 'Ayush Yadav',
    default_demo_url: '',
    ai_tone: 'friendly-professional',
    mode: 'hybrid',
    whatsapp_graph_version: WHATSAPP_GRAPH_VERSION,
    outreach_template: DEFAULT_OUTREACH_TEMPLATE,
    demo_seeded: false,
    updated_at: null,
  };
}

export async function fetchUserSettings(uid: string): Promise<SettingsRecord> {
  const colPath = `users/${uid}/settings`;
  try {
    const q = query(collection(db, colPath), where('owner_id', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) {
      return defaultSettings(uid);
    }
    const data = snap.docs[0].data();
    return {
      owner_id: String(data.owner_id ?? uid),
      agency_name: String(data.agency_name ?? 'Vortex Creativity'),
      founder_name: String(data.founder_name ?? 'Ayush Yadav'),
      default_demo_url: String(data.default_demo_url ?? ''),
      ai_tone: (data.ai_tone as AiTone) ?? 'friendly-professional',
      mode: (data.mode as WorkspaceMode) ?? 'hybrid',
      whatsapp_graph_version: String(data.whatsapp_graph_version ?? WHATSAPP_GRAPH_VERSION),
      outreach_template: String(data.outreach_template ?? DEFAULT_OUTREACH_TEMPLATE),
      demo_seeded: Boolean(data.demo_seeded),
      updated_at: toDate(data.updated_at),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveUserSettings(
  uid: string,
  settings: Omit<SettingsRecord, 'owner_id' | 'updated_at'>,
  isExisting: boolean,
): Promise<void> {
  const docPath = `users/${uid}/settings/profile`;
  const payload = {
    owner_id: uid,
    agency_name: truncate(settings.agency_name.trim() || 'Vortex Creativity', FIELD_LIMITS.agencyNameMax),
    founder_name: truncate(settings.founder_name.trim() || 'Ayush Yadav', FIELD_LIMITS.founderNameMax),
    default_demo_url: truncate(settings.default_demo_url.trim(), FIELD_LIMITS.demoUrlMax),
    ai_tone: settings.ai_tone,
    mode: settings.mode,
    whatsapp_graph_version: WHATSAPP_GRAPH_VERSION,
    outreach_template: truncate(
      settings.outreach_template.trim() || DEFAULT_OUTREACH_TEMPLATE,
      FIELD_LIMITS.templateMax,
    ),
    demo_seeded: Boolean(settings.demo_seeded),
    updated_at: serverTimestamp(),
  };

  try {
    const ref = doc(db, docPath);
    if (isExisting) {
      await updateDoc(ref, {
        agency_name: payload.agency_name,
        founder_name: payload.founder_name,
        default_demo_url: payload.default_demo_url,
        ai_tone: payload.ai_tone,
        mode: payload.mode,
        whatsapp_graph_version: payload.whatsapp_graph_version,
        outreach_template: payload.outreach_template,
        demo_seeded: payload.demo_seeded,
        updated_at: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function fetchLeads(uid: string): Promise<LeadRecord[]> {
  const colPath = `users/${uid}/leads`;
  try {
    const q = query(
      collection(db, colPath),
      where('owner_id', '==', uid),
      orderBy('last_message_at', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        owner_id: String(data.owner_id ?? uid),
        name: String(data.name ?? ''),
        business_type: String(data.business_type ?? ''),
        city: String(data.city ?? ''),
        phone_e164: String(data.phone_e164 ?? ''),
        status: (data.status as LeadStatus) ?? 'New',
        source: String(data.source ?? 'Walk-in'),
        consent_checked: Boolean(data.consent_checked),
        notes: String(data.notes ?? ''),
        ai_summary: String(data.ai_summary ?? ''),
        hot_reason: String(data.hot_reason ?? ''),
        ai_paused: Boolean(data.ai_paused),
        is_demo: Boolean(data.is_demo),
        last_message_at: toDate(data.last_message_at),
        created_at: toDate(data.created_at),
        updated_at: toDate(data.updated_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export interface CreateLeadInput {
  id?: string;
  name: string;
  business_type: string;
  city: string;
  phone_e164: string;
  status?: LeadStatus;
  source: string;
  consent_checked: boolean;
  notes?: string;
  ai_summary?: string;
  hot_reason?: string;
  ai_paused?: boolean;
  is_demo?: boolean;
}

export function generateSafeId(prefix = 'id'): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${randomPart}`;
}

export async function createLead(uid: string, input: CreateLeadInput): Promise<string> {
  const leadId = input.id ?? generateSafeId('lead');
  const docPath = `users/${uid}/leads/${leadId}`;
  try {
    await setDoc(doc(db, docPath), {
      owner_id: uid,
      name: truncate(input.name.trim(), FIELD_LIMITS.nameMax),
      business_type: truncate(input.business_type.trim(), FIELD_LIMITS.businessTypeMax),
      city: truncate(input.city.trim(), FIELD_LIMITS.cityMax),
      phone_e164: input.phone_e164.trim(),
      status: input.status ?? 'New',
      source: truncate(input.source.trim() || 'Walk-in', FIELD_LIMITS.sourceMax),
      consent_checked: Boolean(input.consent_checked),
      notes: truncate((input.notes ?? '').trim(), FIELD_LIMITS.notesMax),
      ai_summary: truncate((input.ai_summary ?? '').trim(), FIELD_LIMITS.aiSummaryMax),
      hot_reason: truncate((input.hot_reason ?? '').trim(), FIELD_LIMITS.hotReasonMax),
      ai_paused: Boolean(input.ai_paused),
      is_demo: Boolean(input.is_demo),
      last_message_at: serverTimestamp(),
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return leadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateLeadFields(
  uid: string,
  leadId: string,
  patch: Partial<{
    name: string;
    business_type: string;
    city: string;
    phone_e164: string;
    source: string;
    consent_checked: boolean;
    notes: string;
    status: LeadStatus;
    ai_summary: string;
    hot_reason: string;
    ai_paused: boolean;
    touchLastMessage: boolean;
  }>,
): Promise<void> {
  const docPath = `users/${uid}/leads/${leadId}`;
  const data: Record<string, unknown> = {
    updated_at: serverTimestamp(),
  };

  if (patch.name !== undefined) data.name = truncate(patch.name.trim(), FIELD_LIMITS.nameMax);
  if (patch.business_type !== undefined)
    data.business_type = truncate(patch.business_type.trim(), FIELD_LIMITS.businessTypeMax);
  if (patch.city !== undefined) data.city = truncate(patch.city.trim(), FIELD_LIMITS.cityMax);
  if (patch.phone_e164 !== undefined) data.phone_e164 = patch.phone_e164.trim();
  if (patch.source !== undefined) data.source = truncate(patch.source.trim(), FIELD_LIMITS.sourceMax);
  if (patch.consent_checked !== undefined) data.consent_checked = Boolean(patch.consent_checked);
  if (patch.notes !== undefined) data.notes = truncate(patch.notes.trim(), FIELD_LIMITS.notesMax);
  if (patch.status !== undefined) data.status = patch.status;
  if (patch.ai_summary !== undefined) data.ai_summary = truncate(patch.ai_summary.trim(), FIELD_LIMITS.aiSummaryMax);
  if (patch.hot_reason !== undefined) data.hot_reason = truncate(patch.hot_reason.trim(), FIELD_LIMITS.hotReasonMax);
  if (patch.ai_paused !== undefined) data.ai_paused = Boolean(patch.ai_paused);
  if (patch.touchLastMessage) data.last_message_at = serverTimestamp();

  try {
    await updateDoc(doc(db, docPath), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteLeadWithMessages(uid: string, leadId: string): Promise<void> {
  const msgColPath = `users/${uid}/leads/${leadId}/messages`;
  const leadPath = `users/${uid}/leads/${leadId}`;
  try {
    const q = query(collection(db, msgColPath), where('owner_id', '==', uid), limit(100));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, leadPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, leadPath);
  }
}

export async function fetchMessages(uid: string, leadId: string): Promise<MessageRecord[]> {
  const colPath = `users/${uid}/leads/${leadId}/messages`;
  try {
    const q = query(
      collection(db, colPath),
      where('owner_id', '==', uid),
      orderBy('created_at', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        owner_id: String(data.owner_id ?? uid),
        lead_id: String(data.lead_id ?? leadId),
        sender: (data.sender as MessageSender) ?? 'client',
        content: String(data.content ?? ''),
        language: (data.language as Language) ?? 'hinglish',
        created_at: toDate(data.created_at),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function addMessage(
  uid: string,
  leadId: string,
  input: { sender: MessageSender; content: string; language: Language },
): Promise<MessageRecord> {
  const msgId = generateSafeId('msg');
  const docPath = `users/${uid}/leads/${leadId}/messages/${msgId}`;
  const cleanContent = truncate(input.content.trim(), FIELD_LIMITS.messageContentMax);
  try {
    await setDoc(doc(db, docPath), {
      owner_id: uid,
      lead_id: leadId,
      sender: input.sender,
      content: cleanContent,
      language: input.language,
      created_at: serverTimestamp(),
    });
    return {
      id: msgId,
      owner_id: uid,
      lead_id: leadId,
      sender: input.sender,
      content: cleanContent,
      language: input.language,
      created_at: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
