import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  CheckSquare,
  LogOut,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { SignInScreen } from './components/SignInScreen.tsx';
import { TodaysActionsScreen } from './components/TodaysActionsScreen.tsx';
import { LeadsScreen } from './components/LeadsScreen.tsx';
import { LeadDetailScreen } from './components/LeadDetailScreen.tsx';
import { DashboardScreen } from './components/DashboardScreen.tsx';
import { LeadFormModal } from './components/LeadFormModal.tsx';
import { CsvUploadModal } from './components/CsvUploadModal.tsx';
import { auth } from './lib/firebase.ts';
import { fetchModelInfo } from './lib/api.ts';
import {
  clearDemoLeads,
  createLead,
  createLeadsBatch,
  deleteLeadWithActivities,
  ensureUserProfile,
  seedDemoLeads,
  subscribeToLeads,
  updateLeadDetails,
  type LeadFormInput,
} from './lib/leadsService.ts';
import type { LeadRecord, ModelInfo } from './types/lead.ts';

type ActiveScreen = 'today' | 'leads' | 'detail' | 'dashboard';

function LeadSenseWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [centreName, setCentreName] = useState('LeadSense Coaching Centre');
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  const [screen, setScreen] = useState<ActiveScreen>('today');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  const [showLeadModal, setShowLeadModal] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setLeads([]);
      setLeadsLoading(false);
      return;
    }

    let active = true;
    setLeadsLoading(true);
    setLeadsError(null);

    ensureUserProfile(user)
      .then((profile) => {
        if (active) setCentreName(profile.centreName);
      })
      .catch((err) => {
        if (active) setLeadsError(err instanceof Error ? err.message : 'Failed to load profile.');
      });

    fetchModelInfo()
      .then((info) => {
        if (active) setModelInfo(info);
      })
      .catch(() => {
        // Non-blocking
      });

    const unsubLeads = subscribeToLeads(
      user.uid,
      (items) => {
        if (!active) return;
        setLeads(items);
        setLeadsLoading(false);
        setSelectedLeadId((prev) => {
          if (prev && items.some((i) => i.id === prev)) return prev;
          return items[0]?.id ?? null;
        });
      },
      (err) => {
        if (!active) return;
        setLeadsError(err.message);
        setLeadsLoading(false);
      }
    );

    return () => {
      active = false;
      unsubLeads();
    };
  }, [authReady, user]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? leads[0] ?? null,
    [leads, selectedLeadId]
  );

  const handleOpenLeadDetail = (leadId: string) => {
    setSelectedLeadId(leadId);
    setScreen('detail');
  };

  const handleSaveLead = async (input: LeadFormInput) => {
    if (!user) return;
    if (editingLead) {
      await updateLeadDetails(editingLead, input);
    } else {
      const created = await createLead(user.uid, input, false);
      setSelectedLeadId(created.id);
    }
  };

  const handleSeedDemo = async () => {
    if (!user) return;
    setSeedingDemo(true);
    setLeadsError(null);
    try {
      await seedDemoLeads(user.uid);
    } catch (err) {
      setLeadsError(err instanceof Error ? err.message : 'Unable to load sample demo leads.');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleClearDemo = async () => {
    setSeedingDemo(true);
    setLeadsError(null);
    try {
      await clearDemoLeads(leads);
    } catch (err) {
      setLeadsError(err instanceof Error ? err.message : 'Unable to clear demo leads.');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleDeleteLead = async (lead: LeadRecord) => {
    await deleteLeadWithActivities(lead.id);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-600">Loading LeadSense...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-semibold text-slate-900">Verified Email Required</h1>
          <p className="text-sm text-slate-600">
            Please sign in with a verified Google email address to access student leads.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3B] rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: ActiveScreen; label: string; icon: React.ReactNode }> = [
    { id: 'today', label: "Today's Actions", icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'leads', label: 'Leads', icon: <Users className="w-4 h-4" /> },
    { id: 'detail', label: 'Lead Detail', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B1F3B] text-white">
        <div className="px-6 py-5 border-b border-white/10">
          <span className="text-xl font-bold tracking-tight whitespace-nowrap">LeadSense</span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {modelInfo && (
            <div className="text-xs text-blue-200/80 leading-relaxed">
              Model: {modelInfo.modelVersion}
              {modelInfo.isDemoWeights ? ' (Demo weights)' : ''}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user.displayName || 'Staff Member'}
              </p>
              <p className="text-[11px] text-blue-200/80 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 text-blue-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden text-lg font-bold text-[#0B1F3B] whitespace-nowrap shrink-0">
                LeadSense
              </span>
              <span className="hidden lg:inline text-sm font-medium text-slate-600 truncate">
                {centreName}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                  setShowLeadModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Lead</span>
              </button>

              <button
                type="button"
                onClick={() => signOut(auth)}
                className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {screen === 'today' && (
            <TodaysActionsScreen
              leads={leads}
              loading={leadsLoading}
              error={leadsError}
              seedingDemo={seedingDemo}
              onSelectLead={handleOpenLeadDetail}
              onAddLead={() => {
                setEditingLead(null);
                setShowLeadModal(true);
              }}
              onSeedDemo={handleSeedDemo}
            />
          )}

          {screen === 'leads' && (
            <LeadsScreen
              leads={leads}
              loading={leadsLoading}
              error={leadsError}
              seedingDemo={seedingDemo}
              onAddLead={() => {
                setEditingLead(null);
                setShowLeadModal(true);
              }}
              onEditLead={(lead) => {
                setEditingLead(lead);
                setShowLeadModal(true);
              }}
              onOpenCsv={() => setShowCsvModal(true)}
              onSelectLead={handleOpenLeadDetail}
              onDeleteLead={handleDeleteLead}
              onSeedDemo={handleSeedDemo}
              onClearDemo={handleClearDemo}
            />
          )}

          {screen === 'detail' && (
            <LeadDetailScreen
              uid={user.uid}
              centreName={centreName}
              leads={leads}
              selectedLead={selectedLead}
              onSelectLead={(id) => setSelectedLeadId(id)}
              onBack={() => setScreen('today')}
              onEditLead={(lead) => {
                setEditingLead(lead);
                setShowLeadModal(true);
              }}
            />
          )}

          {screen === 'dashboard' && (
            <DashboardScreen
              leads={leads}
              loading={leadsLoading}
              onSelectLead={handleOpenLeadDetail}
              onGoToActions={() => setScreen('today')}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (compact <= 15% height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 h-14">
        {navItems.map((item) => {
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-800' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-[72px]">
                {item.id === 'today' ? 'Today' : item.id === 'detail' ? 'Detail' : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {showLeadModal && (
        <LeadFormModal
          existingLead={editingLead}
          onClose={() => {
            setShowLeadModal(false);
            setEditingLead(null);
          }}
          onSubmit={handleSaveLead}
        />
      )}

      {showCsvModal && (
        <CsvUploadModal
          onClose={() => setShowCsvModal(false)}
          onImport={async (rows) => createLeadsBatch(user.uid, rows, false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LeadSenseWorkspace />
    </ErrorBoundary>
  );
}
