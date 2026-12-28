/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Users, MessageSquare, PhoneCall, Settings2, LogOut, Plus } from 'lucide-react';
import {
  type FirstMessageOption,
  type Language,
  type LeadRecord,
  type LeadStatus,
  type MessageRecord,
  type SettingsRecord,
} from './shared/schema';
import {
  addMessage,
  auth,
  createLead,
  defaultSettings,
  deleteLeadWithMessages,
  fetchLeads,
  fetchMessages,
  fetchUserSettings,
  saveUserSettings,
  signInWithGoogle,
  signOutUser,
  updateLeadFields,
  type CreateLeadInput,
} from './lib/firebase';
import { seedDemoLeadsForUser } from './lib/demoData';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastStack, type ToastItem } from './components/Toast';
import { LeadsTab } from './components/LeadsTab';
import { AiChatTab } from './components/AiChatTab';
import { CallQueueTab } from './components/CallQueueTab';
import { ApiRulesTab } from './components/ApiRulesTab';
import { AddLeadModal } from './components/AddLeadModal';
import { FirstMessageModal } from './components/FirstMessageModal';

type TabKey = 'leads' | 'chat' | 'calls' | 'rules';

function SalesDeskWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('leads');
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [settings, setSettings] = useState<SettingsRecord>(() => defaultSettings(''));
  const [hasSettingsDoc, setHasSettingsDoc] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [firstMsgLead, setFirstMsgLead] = useState<LeadRecord | null>(null);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => notify('success', 'Copied to clipboard.'))
          .catch(() => notify('error', 'Could not copy automatically.'));
      } else {
        notify('info', 'Select the message text to copy.');
      }
    },
    [notify],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load workspace data when signed in
  const refreshLeads = useCallback(
    async (uid: string) => {
      const list = await fetchLeads(uid);
      setLeads(list);
      setSelectedLeadId((prev) => (prev && list.some((l) => l.id === prev) ? prev : list[0]?.id ?? null));
      return list;
    },
    [],
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLeads([]);
      setMessages([]);
      setSelectedLeadId(null);
      setLoadingLeads(false);
      return;
    }

    let cancelled = false;
    const init = async () => {
      setLoadingLeads(true);
      try {
        const loadedSettings = await fetchUserSettings(user.uid);
        if (cancelled) return;
        const exists = loadedSettings.updated_at !== null;
        setSettings(loadedSettings);
        setHasSettingsDoc(exists);

        let loadedLeads = await fetchLeads(user.uid);
        if (cancelled) return;

        // One-time demo seed on brand new workspace only (guarded by demo_seeded flag)
        if (!exists && !loadedSettings.demo_seeded && loadedLeads.length === 0) {
          await saveUserSettings(
            user.uid,
            { ...loadedSettings, demo_seeded: true },
            false,
          );
          await seedDemoLeadsForUser(user.uid);
          if (cancelled) return;
          setHasSettingsDoc(true);
          setSettings({ ...loadedSettings, demo_seeded: true, updated_at: new Date() });
          loadedLeads = await fetchLeads(user.uid);
        }

        if (!cancelled) {
          setLeads(loadedLeads);
          setSelectedLeadId((prev) =>
            prev && loadedLeads.some((l) => l.id === prev) ? prev : loadedLeads[0]?.id ?? null,
          );
        }
      } catch (err) {
        if (!cancelled) {
          notify('error', err instanceof Error ? err.message : 'Failed to load workspace data.');
        }
      } finally {
        if (!cancelled) setLoadingLeads(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, notify]);

  // Load messages when active chat lead changes
  useEffect(() => {
    if (!user || !selectedLeadId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    const loadThread = async () => {
      setLoadingMessages(true);
      try {
        const msgs = await fetchMessages(user.uid, selectedLeadId);
        if (!cancelled) setMessages(msgs);
      } catch (err) {
        if (!cancelled) {
          notify('error', err instanceof Error ? err.message : 'Failed to load chat history.');
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    };
    void loadThread();
    return () => {
      cancelled = true;
    };
  }, [user, selectedLeadId, notify]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      notify('info', 'Signed out.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const handleSaveLeads = async (inputs: CreateLeadInput[]) => {
    if (!user) return;
    let lastId: string | null = null;
    for (const item of inputs) {
      lastId = await createLead(user.uid, item);
    }
    await refreshLeads(user.uid);
    if (lastId) setSelectedLeadId(lastId);
    notify('success', `Saved ${inputs.length} lead${inputs.length === 1 ? '' : 's'}.`);
  };

  const handleDeleteLead = async (lead: LeadRecord) => {
    if (!user) return;
    await deleteLeadWithMessages(user.uid, lead.id);
    await refreshLeads(user.uid);
    notify('info', `Removed ${lead.name}.`);
  };

  const handleClearDemo = async () => {
    if (!user) return;
    const demoLeads = leads.filter((l) => l.is_demo);
    if (demoLeads.length === 0) return;
    setClearingDemo(true);
    try {
      for (const lead of demoLeads) {
        await deleteLeadWithMessages(user.uid, lead.id);
      }
      await refreshLeads(user.uid);
      notify('success', 'Demo leads cleared.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to clear demo leads.');
    } finally {
      setClearingDemo(false);
    }
  };

  const handleLoadDemo = async () => {
    if (!user) return;
    setSeedingDemo(true);
    try {
      await seedDemoLeadsForUser(user.uid);
      await saveUserSettings(user.uid, { ...settings, demo_seeded: true }, hasSettingsDoc);
      setHasSettingsDoc(true);
      await refreshLeads(user.uid);
      notify('success', 'Loaded 5 sample demo leads.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load demo leads.');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleStatusChange = async (lead: LeadRecord, nextStatus: LeadStatus) => {
    if (!user) return;
    await updateLeadFields(user.uid, lead.id, { status: nextStatus });
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status: nextStatus } : l)));
    notify('success', `${lead.name} moved to ${nextStatus}.`);
  };

  const handleToggleAiPause = async (lead: LeadRecord) => {
    if (!user) return;
    const nextPaused = !lead.ai_paused;
    await updateLeadFields(user.uid, lead.id, { ai_paused: nextPaused });
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ai_paused: nextPaused } : l)));
    notify(
      'info',
      nextPaused ? 'AI drafting paused — Manual Takeover active.' : 'AI drafting resumed.',
    );
  };

  const handleLogMessage = async (
    lead: LeadRecord,
    sender: 'client' | 'ai_draft' | 'sent_by_ayush',
    content: string,
    language: Language,
  ) => {
    if (!user) return;
    const saved = await addMessage(user.uid, lead.id, { sender, content, language });
    if (lead.id === selectedLeadId) {
      setMessages((prev) => [...prev, saved]);
    }
    await updateLeadFields(user.uid, lead.id, { touchLastMessage: true });
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, last_message_at: new Date() } : l)),
    );
  };

  const handleUpdateLeadInsights = async (
    lead: LeadRecord,
    patch: Partial<{ ai_summary: string; hot_reason: string; status: LeadStatus }>,
  ) => {
    if (!user) return;
    await updateLeadFields(user.uid, lead.id, { ...patch, touchLastMessage: true });
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, ...patch, last_message_at: new Date() } : l)),
    );
  };

  const handleMarkFirstMessageSent = async (lead: LeadRecord, option: FirstMessageOption) => {
    await handleLogMessage(lead, 'sent_by_ayush', option.message, option.language);
    if (lead.status === 'New') {
      await handleStatusChange(lead, 'Warm');
    }
    setSelectedLeadId(lead.id);
    setActiveTab('chat');
    notify('success', 'First outreach logged to chat history.');
  };

  const handleSaveSettings = async (patch: Omit<SettingsRecord, 'owner_id' | 'updated_at'>) => {
    if (!user) return;
    await saveUserSettings(user.uid, patch, hasSettingsDoc);
    setHasSettingsDoc(true);
    setSettings({ ...patch, owner_id: user.uid, updated_at: new Date() });
  };

  const hotCount = useMemo(() => leads.filter((l) => l.status === 'Hot').length, [leads]);
  const hasDemoLeads = useMemo(() => leads.some((l) => l.is_demo), [leads]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B141A] flex items-center justify-center text-sm text-[#8696A0]">
        Loading Vortex SalesDesk...
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} loading={authLoading} error={authError} />;
  }

  const navItems: Array<{ key: TabKey; label: string; icon: typeof Users; badge?: number }> = [
    { key: 'leads', label: 'Leads', icon: Users },
    { key: 'chat', label: 'AI Chat', icon: MessageSquare },
    { key: 'calls', label: 'Call Queue', icon: PhoneCall, badge: hotCount },
    { key: 'rules', label: 'API & Rules', icon: Settings2 },
  ];

  const modeLabel =
    settings.mode === 'hybrid' ? 'Hybrid Mode · Live' : 'Sandbox API · Not Connected';

  return (
    <div className="min-h-screen bg-[#0B141A] text-[#E9EDEF] flex overflow-x-hidden">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 bg-[#111B21] border-r border-[#222E35] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#222E35] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#00A884] text-[#0B141A] font-bold text-sm flex items-center justify-center shrink-0">
            VC
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#E9EDEF] truncate">Vortex SalesDesk</p>
            <p className="text-[11px] text-[#8696A0] truncate">{settings.agency_name}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ key, label, icon: Icon, badge }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#00A884]/15 text-[#00A884]'
                    : 'text-[#8696A0] hover:bg-[#182229] hover:text-[#E9EDEF]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {typeof badge === 'number' && badge > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#F25C54]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#222E35] space-y-3">
          <div className="text-[11px] text-[#8696A0] leading-snug">
            <p className="font-medium text-[#E9EDEF] truncate">{user.displayName || settings.founder_name}</p>
            <p className="truncate">{modeLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full min-h-[40px] px-3 inline-flex items-center justify-center gap-2 rounded-lg border border-[#222E35] text-xs font-medium text-[#8696A0] hover:text-[#E9EDEF] hover:bg-[#182229]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 bg-[#111B21]/95 backdrop-blur-sm border-b border-[#222E35] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-lg bg-[#00A884] text-[#0B141A] font-bold text-xs flex items-center justify-center shrink-0">
              VC
            </div>
            <h1 className="text-base font-semibold text-[#E9EDEF] truncate whitespace-nowrap">
              {navItems.find((n) => n.key === activeTab)?.label ?? 'Vortex SalesDesk'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-[#8696A0] whitespace-nowrap">
              {modeLabel}
            </span>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="lg:hidden min-h-[40px] px-3 inline-flex items-center gap-1 rounded-lg bg-[#00A884] text-[#0B141A] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#222E35] text-[#8696A0]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 py-5 pb-24 lg:pb-8">
          {activeTab === 'leads' && (
            <LeadsTab
              leads={leads}
              loading={loadingLeads}
              hasDemoLeads={hasDemoLeads}
              clearingDemo={clearingDemo}
              seedingDemo={seedingDemo}
              onOpenAddModal={() => setAddModalOpen(true)}
              onOpenChat={(leadId) => {
                setSelectedLeadId(leadId);
                setActiveTab('chat');
              }}
              onOpenFirstMessage={(lead) => setFirstMsgLead(lead)}
              onClearDemo={handleClearDemo}
              onLoadDemo={handleLoadDemo}
              onDeleteLead={handleDeleteLead}
              onExportSuccess={() => notify('success', 'Leads exported as CSV.')}
            />
          )}

          {activeTab === 'chat' && (
            <AiChatTab
              leads={leads}
              selectedLeadId={selectedLeadId}
              messages={messages}
              loadingMessages={loadingMessages}
              settings={settings}
              onSelectLead={setSelectedLeadId}
              onStatusChange={handleStatusChange}
              onToggleAiPause={handleToggleAiPause}
              onLogMessage={handleLogMessage}
              onUpdateLeadInsights={handleUpdateLeadInsights}
              onCopy={handleCopy}
              onNotify={notify}
              onOpenFirstMessage={(lead) => setFirstMsgLead(lead)}
            />
          )}

          {activeTab === 'calls' && (
            <CallQueueTab
              leads={leads}
              settings={settings}
              onMarkClosed={(lead) => handleStatusChange(lead, 'Closed')}
              onMoveWarm={(lead) => handleStatusChange(lead, 'Warm')}
              onOpenChat={(leadId) => {
                setSelectedLeadId(leadId);
                setActiveTab('chat');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'rules' && (
            <ApiRulesTab
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111B21]/95 backdrop-blur-md border-t border-[#222E35] pb-safe"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map(({ key, label, icon: Icon, badge }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors relative ${
                  active ? 'text-[#00A884]' : 'text-[#8696A0]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate whitespace-nowrap">{label}</span>
                {typeof badge === 'number' && badge > 0 && (
                  <span className="absolute top-2 right-[24%] font-mono text-[10px] font-bold text-[#F25C54]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Toasts */}
      <AddLeadModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSaveLeads={handleSaveLeads}
      />

      <FirstMessageModal
        lead={firstMsgLead}
        settings={settings}
        onClose={() => setFirstMsgLead(null)}
        onMarkSent={handleMarkFirstMessageSent}
        onCopy={handleCopy}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SalesDeskWorkspace />
    </ErrorBoundary>
  );
}
