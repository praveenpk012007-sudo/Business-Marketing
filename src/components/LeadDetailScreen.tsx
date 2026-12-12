import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  History,
  MessageSquareText,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { draftFollowupOnServer, scoreLeadOnServer } from '../lib/api.ts';
import {
  ACTIVITY_CHANNEL_LABELS,
  BUDGET_LABELS,
  CHANNEL_LABELS,
  computeDaysSince,
  formatFirestoreTimestamp,
  labelStyles,
  LANGUAGE_LABELS,
  OUTCOME_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
  SUGGESTED_ACTION_LABELS,
  todayIsoDate,
  URGENCY_LABELS,
} from '../lib/formatters.ts';
import { loadLeadActivities, logLeadContact } from '../lib/leadsService.ts';
import type {
  ActivityChannel,
  ActivityOutcome,
  BudgetFit,
  DraftFollowupResponse,
  LeadActivityRecord,
  LeadLanguage,
  LeadRecord,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
  ScoreResult,
} from '../types/lead.ts';

interface LeadDetailScreenProps {
  uid: string;
  centreName: string;
  leads: LeadRecord[];
  selectedLead: LeadRecord | null;
  onSelectLead: (leadId: string) => void;
  onBack: () => void;
  onEditLead: (lead: LeadRecord) => void;
}

export function LeadDetailScreen({
  uid,
  centreName,
  leads,
  selectedLead,
  onSelectLead,
  onBack,
  onEditLead,
}: LeadDetailScreenProps) {
  // Contact history
  const [activities, setActivities] = useState<LeadActivityRecord[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);

  // Follow-up drafter
  const [draftLang, setDraftLang] = useState<LeadLanguage>('english');
  const [draftChannel, setDraftChannel] = useState<PreferredChannel>('whatsapp');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<DraftFollowupResponse | null>(null);
  const [editableSubject, setEditableSubject] = useState('');
  const [editableMessage, setEditableMessage] = useState('');
  const [humanReviewed, setHumanReviewed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Log contact form
  const [logChannel, setLogChannel] = useState<ActivityChannel>('call');
  const [logOutcome, setLogOutcome] = useState<ActivityOutcome>('connected');
  const [logStage, setLogStage] = useState<LeadStage>('contacted');
  const [logDemoAttended, setLogDemoAttended] = useState(false);
  const [logReplyInc, setLogReplyInc] = useState(0);
  const [logNextFollowUp, setLogNextFollowUp] = useState(todayIsoDate());
  const [logSummary, setLogSummary] = useState('');
  const [loggingContact, setLoggingContact] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  // What-if Simulator
  const [whatIfStage, setWhatIfStage] = useState<LeadStage>('new');
  const [whatIfDemo, setWhatIfDemo] = useState(false);
  const [whatIfBudget, setWhatIfBudget] = useState<BudgetFit>('medium');
  const [whatIfUrgency, setWhatIfUrgency] = useState<LeadUrgency>('within_month');
  const [whatIfReplies, setWhatIfReplies] = useState(0);
  const [whatIfDays, setWhatIfDays] = useState(0);
  const [whatIfScore, setWhatIfScore] = useState<ScoreResult | null>(null);
  const [simulating, setSimulating] = useState(false);

  // Reset per-lead local state when selectedLead changes
  useEffect(() => {
    if (!selectedLead) return;

    setDraftLang(selectedLead.preferredLanguage);
    setDraftChannel(selectedLead.preferredChannel);
    setDraftResult(null);
    setEditableSubject('');
    setEditableMessage('');
    setHumanReviewed(false);
    setDraftError(null);
    setCopied(false);

    setLogChannel(selectedLead.preferredChannel);
    setLogStage(selectedLead.stage);
    setLogDemoAttended(selectedLead.demoAttended);
    setLogReplyInc(0);
    setLogSummary('');
    setLogError(null);

    const days = computeDaysSince(selectedLead.lastContactDate);
    setWhatIfStage(selectedLead.stage);
    setWhatIfDemo(selectedLead.demoAttended);
    setWhatIfBudget(selectedLead.budgetFit);
    setWhatIfUrgency(selectedLead.urgency);
    setWhatIfReplies(selectedLead.inboundReplies);
    setWhatIfDays(days);
    setWhatIfScore(null);

    let cancelled = false;
    setLoadingActivities(true);
    setActivitiesError(null);
    loadLeadActivities(selectedLead.id)
      .then((items) => {
        if (!cancelled) setActivities(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setActivitiesError(err instanceof Error ? err.message : 'Unable to load contact history.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingActivities(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLead?.id]);

  // Run What-if simulation on the server when controls differ from saved lead
  useEffect(() => {
    if (!selectedLead) return;
    const savedDays = computeDaysSince(selectedLead.lastContactDate);
    const changed =
      whatIfStage !== selectedLead.stage ||
      whatIfDemo !== selectedLead.demoAttended ||
      whatIfBudget !== selectedLead.budgetFit ||
      whatIfUrgency !== selectedLead.urgency ||
      whatIfReplies !== selectedLead.inboundReplies ||
      whatIfDays !== savedDays;

    if (!changed) {
      setWhatIfScore(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setSimulating(true);
      scoreLeadOnServer({
        source: selectedLead.source,
        stage: whatIfStage,
        budgetFit: whatIfBudget,
        urgency: whatIfUrgency,
        demoAttended: whatIfDemo,
        inboundReplies: whatIfReplies,
        contactCount: selectedLead.contactCount,
        lastContactDate: selectedLead.lastContactDate,
        preferredChannel: selectedLead.preferredChannel,
        daysSinceLastContactOverride: whatIfDays,
      })
        .then((res) => {
          if (!cancelled) setWhatIfScore(res);
        })
        .catch(() => {
          // Keep previous simulation if transient error
        })
        .finally(() => {
          if (!cancelled) setSimulating(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    selectedLead,
    whatIfStage,
    whatIfDemo,
    whatIfBudget,
    whatIfUrgency,
    whatIfReplies,
    whatIfDays,
  ]);

  if (!selectedLead) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Select a lead to inspect</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Choose a student enquiry from Today&apos;s Actions or Leads to view their score drivers,
          What-if simulator, contact history, and follow-up drafter.
        </p>
        {leads.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {leads.slice(0, 5).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLead(l.id)}
                className="px-3.5 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                {l.name} ({l.score})
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const daysSince = computeDaysSince(selectedLead.lastContactDate);
  const style = labelStyles(selectedLead.label);
  const isClosed = selectedLead.stage === 'enrolled' || selectedLead.stage === 'lost';

  const handleGenerateDraft = async () => {
    setDrafting(true);
    setDraftError(null);
    setHumanReviewed(false);
    setCopied(false);
    try {
      const res = await draftFollowupOnServer({
        leadName: selectedLead.name,
        courseInterest: selectedLead.courseInterest,
        stage: selectedLead.stage,
        source: selectedLead.source,
        demoAttended: selectedLead.demoAttended,
        preferredChannel: selectedLead.preferredChannel,
        language: draftLang,
        channel: draftChannel,
        notes: selectedLead.notes,
        daysSinceLastContact: daysSince,
        centreName,
      });
      setDraftResult(res);
      setEditableSubject(res.subject);
      setEditableMessage(res.message);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Unable to generate follow-up draft.');
    } finally {
      setDrafting(false);
    }
  };

  const handleCopyDraft = async () => {
    if (!humanReviewed || !editableMessage.trim()) return;
    const textToCopy =
      draftChannel === 'email' && editableSubject.trim()
        ? `Subject: ${editableSubject.trim()}\n\n${editableMessage.trim()}`
        : editableMessage.trim();
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogSentFromDraft = async () => {
    if (!humanReviewed || !editableMessage.trim() || isClosed) return;
    setLoggingContact(true);
    setLogError(null);
    try {
      await logLeadContact(uid, selectedLead, {
        channel: draftChannel,
        outcome: 'sent_followup',
        summary: `Reviewed & sent ${LANGUAGE_LABELS[draftLang]} ${CHANNEL_LABELS[draftChannel]} follow-up: "${editableMessage.trim().slice(0, 180)}"`,
        draftReviewed: true,
        language: draftLang,
        newStage: selectedLead.stage === 'new' ? 'contacted' : selectedLead.stage,
        demoAttended: selectedLead.demoAttended,
        inboundReplyIncrement: 0,
        nextFollowUpDate: logNextFollowUp,
      });
      const updatedActs = await loadLeadActivities(selectedLead.id);
      setActivities(updatedActs);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Failed to log contact.');
    } finally {
      setLoggingContact(false);
    }
  };

  const handleLogManualContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logSummary.trim() || isClosed) return;
    setLoggingContact(true);
    setLogError(null);
    try {
      await logLeadContact(uid, selectedLead, {
        channel: logChannel,
        outcome: logOutcome,
        summary: logSummary.trim(),
        draftReviewed: false,
        language: 'none',
        newStage: logStage,
        demoAttended: logDemoAttended,
        inboundReplyIncrement: logReplyInc,
        nextFollowUpDate: logNextFollowUp,
      });
      setLogSummary('');
      setLogReplyInc(0);
      const updatedActs = await loadLeadActivities(selectedLead.id);
      setActivities(updatedActs);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Failed to log contact.');
    } finally {
      setLoggingContact(false);
    }
  };

  const resetWhatIf = () => {
    setWhatIfStage(selectedLead.stage);
    setWhatIfDemo(selectedLead.demoAttended);
    setWhatIfBudget(selectedLead.budgetFit);
    setWhatIfUrgency(selectedLead.urgency);
    setWhatIfReplies(selectedLead.inboundReplies);
    setWhatIfDays(daysSince);
    setWhatIfScore(null);
  };

  const scoreDelta = whatIfScore ? whatIfScore.score - selectedLead.score : 0;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          <select
            value={selectedLead.id}
            onChange={(e) => onSelectLead(e.target.value)}
            aria-label="Switch lead"
            className="px-3 py-1.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
          >
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} — {l.score}/100 ({l.label})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => onEditLead(selectedLead)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit Lead Details
        </button>
      </div>

      {/* Lead Header & Score Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {selectedLead.name}
                </h1>
                {selectedLead.isDemo && (
                  <span className="text-xs font-medium text-blue-700">· Demo data</span>
                )}
              </div>
              <p className="text-sm text-slate-700 font-medium">{selectedLead.courseInterest}</p>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="tabular-nums">{selectedLead.phone}</span>
                {selectedLead.email && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLead.email}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{SOURCE_LABELS[selectedLead.source]}</span>
                <span aria-hidden="true">·</span>
                <span>{STAGE_LABELS[selectedLead.stage]}</span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-3xl font-bold tabular-nums text-slate-900">
                {selectedLead.score}
                <span className="text-base font-normal text-slate-400">/100</span>
              </div>
              <p className={`text-sm font-semibold ${style.text}`}>{selectedLead.label} Lead</p>
            </div>
          </div>

          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                selectedLead.label === 'Hot'
                  ? 'bg-red-600'
                  : selectedLead.label === 'Warm'
                  ? 'bg-amber-500'
                  : 'bg-slate-400'
              }`}
              style={{ width: `${selectedLead.score}%` }}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Top 3 Score Drivers
              </h2>
              <ul className="space-y-1.5 text-sm text-slate-800">
                {selectedLead.topReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-blue-800 mt-0.5">0{idx + 1}.</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Recommended Next Step
              </h2>
              <p className="text-sm font-semibold text-slate-900">
                {SUGGESTED_ACTION_LABELS[selectedLead.suggestedAction]}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedLead.suggestedActionReason}
              </p>
              <div className="pt-1 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                <span>Attempts: {selectedLead.contactCount}</span>
                <span>Replies: {selectedLead.inboundReplies}</span>
                <span>
                  Last contact: {selectedLead.lastContactDate ? `${daysSince}d ago` : 'Never'}
                </span>
              </div>
            </div>
          </div>

          {selectedLead.notes && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-500 mb-1">Saved Counsellor Notes</p>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedLead.notes}</p>
            </div>
          )}
        </section>

        {/* What-If Simulator */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-blue-800" />
              <h2 className="text-base font-semibold text-slate-900">What-If Score Simulator</h2>
            </div>
            {whatIfScore && (
              <button
                type="button"
                onClick={resetWhatIf}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Test how attending a demo or updating urgency changes the logistic regression score.
            Does not modify saved data.
          </p>

          <div className="bg-[#0B1F3B] text-white rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-blue-200">Simulated Score</p>
              <p className="text-2xl font-bold tabular-nums mt-0.5">
                {simulating
                  ? '...'
                  : whatIfScore
                  ? `${whatIfScore.score}/100`
                  : `${selectedLead.score}/100`}
              </p>
              <p className="text-xs text-blue-100 mt-0.5">
                {whatIfScore ? `${whatIfScore.label} Lead` : `${selectedLead.label} Lead (Saved)`}
              </p>
            </div>
            {whatIfScore && (
              <div className="text-right">
                <p className="text-xs text-blue-200">Delta</p>
                <p
                  className={`text-lg font-bold tabular-nums ${
                    scoreDelta > 0
                      ? 'text-emerald-300'
                      : scoreDelta < 0
                      ? 'text-red-300'
                      : 'text-white'
                  }`}
                >
                  {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Stage</label>
              <select
                value={whatIfStage}
                onChange={(e) => setWhatIfStage(e.target.value as LeadStage)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(STAGE_LABELS) as LeadStage[]).map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Budget Fit</label>
              <select
                value={whatIfBudget}
                onChange={(e) => setWhatIfBudget(e.target.value as BudgetFit)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(BUDGET_LABELS) as BudgetFit[]).map((b) => (
                  <option key={b} value={b}>
                    {BUDGET_LABELS[b]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Urgency</label>
              <select
                value={whatIfUrgency}
                onChange={(e) => setWhatIfUrgency(e.target.value as LeadUrgency)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(URGENCY_LABELS) as LeadUrgency[]).map((u) => (
                  <option key={u} value={u}>
                    {URGENCY_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Inbound Replies ({whatIfReplies})
              </label>
              <input
                type="range"
                min={0}
                max={6}
                value={whatIfReplies}
                onChange={(e) => setWhatIfReplies(Number(e.target.value))}
                className="w-full accent-blue-800 mt-2"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700">Days Since Last Contact</span>
              <span className="font-mono tabular-nums text-slate-900">{whatIfDays}d</span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              value={whatIfDays}
              onChange={(e) => setWhatIfDays(Number(e.target.value))}
              className="w-full accent-blue-800"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={whatIfDemo}
              onChange={(e) => setWhatIfDemo(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-800"
            />
            <span>Demo class attended</span>
          </label>

          {whatIfScore && whatIfScore.topReasons.length > 0 && (
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
              <p className="font-medium text-slate-800">Simulated Top Drivers:</p>
              {whatIfScore.topReasons.map((r, i) => (
                <p key={i}>· {r}</p>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Follow-Up Drafter & Contact History */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* AI Follow-Up Drafter */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-blue-800" />
              <h2 className="text-base font-semibold text-slate-900">Follow-Up Message Drafter</h2>
            </div>
            <span className="text-xs text-slate-500">Human review required</span>
          </div>

          <p className="text-xs text-slate-600">
            Drafts strictly from saved lead details in English, Tamil, or Tanglish — never invents
            fees, discounts, or batch dates. Falls back to a safe template if AI is unavailable.
          </p>

          <div className="grid sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Language</label>
              <select
                value={draftLang}
                onChange={(e) => setDraftLang(e.target.value as LeadLanguage)}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="english">English</option>
                <option value="tamil">Tamil (தமிழ்)</option>
                <option value="tanglish">Tanglish</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Format</label>
              <select
                value={draftChannel}
                onChange={(e) => setDraftChannel(e.target.value as PreferredChannel)}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="call">Call Script</option>
                <option value="email">Email</option>
              </select>
            </div>

            <button
              type="button"
              disabled={drafting}
              onClick={handleGenerateDraft}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {drafting ? 'Drafting...' : 'Generate Draft'}
            </button>
          </div>

          {draftError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3">
              {draftError}
            </div>
          )}

          {draftResult && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={
                    draftResult.generationSource === 'gemini'
                      ? 'font-medium text-blue-800'
                      : 'font-medium text-amber-800'
                  }
                >
                  {draftResult.generationSource === 'gemini'
                    ? 'Drafted using saved lead details'
                    : draftResult.fallbackReason || 'Generated using safe fallback template'}
                </span>
                {draftResult.usedFacts.length > 0 && (
                  <span className="text-slate-500">
                    Facts used: {draftResult.usedFacts.slice(0, 3).join(', ')}
                  </span>
                )}
              </div>

              {draftChannel === 'email' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={editableSubject}
                    onChange={(e) => setEditableSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Draft Message (Edit before reviewing)
                </label>
                <textarea
                  rows={5}
                  value={editableMessage}
                  onChange={(e) => {
                    setEditableMessage(e.target.value);
                    setHumanReviewed(false);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanReviewed}
                  onChange={(e) => setHumanReviewed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-800 shrink-0"
                />
                <span>
                  I have reviewed this message and verified that no unapproved fees, discounts, or
                  dates are included.
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!humanReviewed || !editableMessage.trim()}
                  onClick={handleCopyDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3B] hover:bg-blue-900 disabled:opacity-40 rounded-lg transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied to Clipboard' : 'Copy Reviewed Draft'}
                </button>

                {!isClosed && (
                  <button
                    type="button"
                    disabled={!humanReviewed || !editableMessage.trim() || loggingContact}
                    onClick={handleLogSentFromDraft}
                    className="px-4 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 rounded-lg transition-colors"
                  >
                    {loggingContact ? 'Logging...' : 'Mark as Sent & Rescore'}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Contact History & Quick Log */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-800" />
            <h2 className="text-base font-semibold text-slate-900">Contact History</h2>
          </div>

          {!isClosed ? (
            <form
              onSubmit={handleLogManualContact}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
            >
              <p className="text-xs font-semibold text-slate-800">Log New Contact / Outcome</p>
              {logError && (
                <div role="alert" className="text-xs text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{logError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-slate-600 mb-1">Channel</label>
                  <select
                    value={logChannel}
                    onChange={(e) => setLogChannel(e.target.value as ActivityChannel)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="call">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                    <option value="note">Note</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">Outcome</label>
                  <select
                    value={logOutcome}
                    onChange={(e) => setLogOutcome(e.target.value as ActivityOutcome)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {(Object.keys(OUTCOME_LABELS) as ActivityOutcome[]).map((o) => (
                      <option key={o} value={o}>
                        {OUTCOME_LABELS[o]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">Updated Stage</label>
                  <select
                    value={logStage}
                    onChange={(e) => {
                      const val = e.target.value as LeadStage;
                      setLogStage(val);
                      if (val === 'demo_attended') setLogDemoAttended(true);
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {(Object.keys(STAGE_LABELS) as LeadStage[]).map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 text-xs items-center">
                <div>
                  <label className="block text-slate-600 mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={logNextFollowUp}
                    onChange={(e) => setLogNextFollowUp(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1.5 pt-3 sm:pt-4">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logDemoAttended}
                      onChange={(e) => setLogDemoAttended(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-800"
                    />
                    <span>Demo attended</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logReplyInc > 0}
                      onChange={(e) => setLogReplyInc(e.target.checked ? 1 : 0)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-800"
                    />
                    <span>Student/parent replied (+1 inbound reply)</span>
                  </label>
                </div>
              </div>

              <textarea
                rows={2}
                maxLength={500}
                required
                value={logSummary}
                onChange={(e) => setLogSummary(e.target.value)}
                placeholder="What was discussed or decided?"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loggingContact || !logSummary.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg"
                >
                  {loggingContact ? 'Saving & Rescoring...' : 'Save Contact Log'}
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
              Lead is marked <strong>{STAGE_LABELS[selectedLead.stage]}</strong>. Edit lead stage to
              reopen outreach logging.
            </div>
          )}

          {loadingActivities && (
            <div className="space-y-3 animate-pulse">
              <div className="h-12 bg-slate-100 rounded-lg" />
              <div className="h-12 bg-slate-100 rounded-lg" />
            </div>
          )}

          {activitiesError && (
            <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {activitiesError}
            </div>
          )}

          {!loadingActivities && activities.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">
              No outreach interactions logged yet for {selectedLead.name}.
            </p>
          )}

          {!loadingActivities && activities.length > 0 && (
            <div className="divide-y divide-slate-100">
              {activities.map((act) => (
                <div key={act.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {ACTIVITY_CHANNEL_LABELS[act.channel]} · {OUTCOME_LABELS[act.outcome]}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {formatFirestoreTimestamp(act.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{act.summary}</p>
                  {act.draftReviewed && (
                    <p className="text-[11px] text-blue-800">
                      Human-reviewed draft ({act.language})
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
