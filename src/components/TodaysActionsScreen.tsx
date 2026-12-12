import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import {
  computeDaysSince,
  labelStyles,
  SOURCE_LABELS,
  STAGE_LABELS,
  SUGGESTED_ACTION_LABELS,
} from '../lib/formatters.ts';
import type { LeadRecord, SuggestedAction } from '../types/lead.ts';

interface TodaysActionsScreenProps {
  leads: LeadRecord[];
  loading: boolean;
  error: string | null;
  seedingDemo: boolean;
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
  onSeedDemo: () => Promise<void>;
}

function actionIcon(action: SuggestedAction) {
  switch (action) {
    case 'call':
      return <Phone className="w-4 h-4 text-blue-800 shrink-0" />;
    case 'whatsapp':
      return <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />;
    case 'email':
      return <Mail className="w-4 h-4 text-indigo-700 shrink-0" />;
    case 'wait':
      return <Clock className="w-4 h-4 text-slate-500 shrink-0" />;
  }
}

export function TodaysActionsScreen({
  leads,
  loading,
  error,
  seedingDemo,
  onSelectLead,
  onAddLead,
  onSeedDemo,
}: TodaysActionsScreenProps) {
  const [filterMode, setFilterMode] = useState<'actionable' | 'all_active'>('actionable');
  const [channelFilter, setChannelFilter] = useState<'all' | SuggestedAction>('all');

  const activeLeads = useMemo(
    () => leads.filter((l) => l.stage !== 'enrolled' && l.stage !== 'lost'),
    [leads]
  );

  const rankedLeads = useMemo(() => {
    return activeLeads
      .map((lead) => {
        const daysSince = computeDaysSince(lead.lastContactDate);
        const priorityScore =
          lead.score + Math.min(25, daysSince * 2) + (lead.suggestedAction === 'wait' ? -40 : 0);
        return { lead, daysSince, priorityScore };
      })
      .filter(({ lead }) => {
        if (filterMode === 'actionable' && lead.suggestedAction === 'wait') return false;
        if (channelFilter !== 'all' && lead.suggestedAction !== channelFilter) return false;
        return true;
      })
      .sort((a, b) => b.priorityScore - a.priorityScore);
  }, [activeLeads, filterMode, channelFilter]);

  const counts = useMemo(() => {
    let calls = 0;
    let whatsapp = 0;
    let email = 0;
    let overdue = 0;
    for (const lead of activeLeads) {
      if (lead.suggestedAction === 'call') calls++;
      if (lead.suggestedAction === 'whatsapp') whatsapp++;
      if (lead.suggestedAction === 'email') email++;
      if (computeDaysSince(lead.lastContactDate) >= 3 && lead.suggestedAction !== 'wait') overdue++;
    }
    return { calls, whatsapp, email, overdue };
  }, [activeLeads]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Today&apos;s Actions</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Active leads ranked by conversion score and days since last contact.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilterMode('actionable')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'actionable'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Contact Today
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all_active')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'all_active'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Include Wait
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Priority Calls</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{counts.calls}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">WhatsApp Follow-Ups</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{counts.whatsapp}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Email Follow-Ups</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{counts.email}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">3+ Days Since Contact</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{counts.overdue}</p>
        </div>
      </div>

      {/* Channel Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['all', 'call', 'whatsapp', 'email', 'wait'] as const).map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => {
              setChannelFilter(ch);
              if (ch === 'wait') setFilterMode('all_active');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              channelFilter === ch
                ? 'bg-[#0B1F3B] text-white border-[#0B1F3B]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {ch === 'all' ? 'All Channels' : SUGGESTED_ACTION_LABELS[ch]}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-4">
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="p-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-slate-200 rounded w-48" />
                <div className="h-3 bg-slate-100 rounded w-80" />
              </div>
              <div className="h-8 bg-slate-200 rounded w-28" />
            </div>
          ))}
        </div>
      )}

      {!loading && leads.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">Your daily outreach queue is empty</h2>
            <p className="text-sm text-slate-600">
              Load the 8 sample coaching centre leads (marked as demo data) or add a student enquiry
              to see ranked daily follow-up recommendations.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={seedingDemo}
              onClick={onSeedDemo}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg"
            >
              {seedingDemo ? 'Loading Demo Leads...' : 'Load 8 Sample Demo Leads'}
            </button>
            <button
              type="button"
              onClick={onAddLead}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Add First Lead
            </button>
          </div>
        </div>
      )}

      {!loading && leads.length > 0 && rankedLeads.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            All caught up for this filter
          </p>
          <p className="text-xs text-slate-500">
            Switch to &ldquo;Include Wait&rdquo; or &ldquo;All Channels&rdquo; to inspect remaining leads.
          </p>
        </div>
      )}

      {!loading && rankedLeads.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {rankedLeads.map(({ lead, daysSince }, index) => {
            const style = labelStyles(lead.label);
            return (
              <div
                key={lead.id}
                onClick={() => onSelectLead(lead.id)}
                className="p-4 sm:p-5 hover:bg-slate-50/90 cursor-pointer transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      #{String(index + 1).padStart(2, '0')}
                    </span>
                    <h2 className="text-base font-semibold text-slate-900 truncate">
                      {lead.name}
                    </h2>
                    <span className={`text-xs font-semibold tabular-nums ${style.text}`}>
                      {lead.label} · {lead.score}/100
                    </span>
                    {lead.isDemo && (
                      <span className="text-xs font-medium text-blue-700">· Demo data</span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-slate-800">{lead.courseInterest}</span>
                    <span aria-hidden="true">·</span>
                    <span>{STAGE_LABELS[lead.stage]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{SOURCE_LABELS[lead.source]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {lead.lastContactDate ? `${daysSince}d since last contact` : 'Never contacted'}
                    </span>
                  </div>

                  {lead.topReasons.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Why: {lead.topReasons.slice(0, 2).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                  <div className="flex items-start sm:items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 max-w-xs">
                    {actionIcon(lead.suggestedAction)}
                    <div className="text-xs">
                      <p className="font-semibold text-slate-900">
                        {SUGGESTED_ACTION_LABELS[lead.suggestedAction]}
                      </p>
                      <p className="text-slate-600 line-clamp-1">{lead.suggestedActionReason}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectLead(lead.id);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Draft &amp; Review</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
