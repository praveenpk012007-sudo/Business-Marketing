import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  computeDaysSince,
  labelStyles,
  SOURCE_LABELS,
  STAGE_LABELS,
  todayIsoDate,
} from '../lib/formatters.ts';
import type { LeadRecord, LeadSource, LeadStage } from '../types/lead.ts';

interface DashboardScreenProps {
  leads: LeadRecord[];
  loading: boolean;
  onSelectLead: (leadId: string) => void;
  onGoToActions: () => void;
}

export function DashboardScreen({
  leads,
  loading,
  onSelectLead,
  onGoToActions,
}: DashboardScreenProps) {
  const today = todayIsoDate();

  const stats = useMemo(() => {
    const total = leads.length;
    const hot = leads.filter((l) => l.label === 'Hot').length;
    const warm = leads.filter((l) => l.label === 'Warm').length;
    const cold = leads.filter((l) => l.label === 'Cold').length;
    const enrolled = leads.filter((l) => l.stage === 'enrolled').length;
    const demoCount = leads.filter((l) => l.isDemo).length;

    const conversionRate = total > 0 ? Math.round((enrolled / total) * 100) : 0;

    // Follow-ups due
    const active = leads.filter((l) => l.stage !== 'enrolled' && l.stage !== 'lost');
    const overdue = active.filter((l) => l.nextFollowUpDate && l.nextFollowUpDate < today);
    const dueToday = active.filter((l) => l.nextFollowUpDate === today);
    const neverContacted = active.filter((l) => !l.lastContactDate);

    const dueList = [...overdue, ...dueToday]
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    // Source breakdown
    const sourceKeys = Object.keys(SOURCE_LABELS) as LeadSource[];
    const bySource = sourceKeys
      .map((src) => {
        const subset = leads.filter((l) => l.source === src);
        const srcEnrolled = subset.filter((l) => l.stage === 'enrolled').length;
        const srcHot = subset.filter((l) => l.label === 'Hot').length;
        const rate = subset.length > 0 ? Math.round((srcEnrolled / subset.length) * 100) : 0;
        return {
          source: src,
          label: SOURCE_LABELS[src],
          total: subset.length,
          hot: srcHot,
          enrolled: srcEnrolled,
          rate,
        };
      })
      .sort((a, b) => b.total - a.total);

    // Stage breakdown
    const stageKeys = Object.keys(STAGE_LABELS) as LeadStage[];
    const byStage = stageKeys.map((st) => ({
      stage: st,
      label: STAGE_LABELS[st],
      count: leads.filter((l) => l.stage === st).length,
    }));

    return {
      total,
      hot,
      warm,
      cold,
      enrolled,
      demoCount,
      conversionRate,
      overdueCount: overdue.length,
      dueTodayCount: dueToday.length,
      neverContactedCount: neverContacted.length,
      dueList,
      bySource,
      byStage,
    };
  }, [leads, today]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-24 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admissions Dashboard</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Pipeline counts, conversion rates by enquiry source, and follow-ups due.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Leads</p>
          <p className="text-3xl font-bold text-slate-900 tabular-nums mt-1">{stats.total}</p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.total - stats.demoCount} real · {stats.demoCount} demo
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Score Distribution</p>
          <p className="text-3xl font-bold text-red-700 tabular-nums mt-1">{stats.hot} Hot</p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.warm} Warm · {stats.cold} Cold
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Follow-Ups Due</p>
          <p className="text-3xl font-bold text-blue-800 tabular-nums mt-1">
            {stats.overdueCount + stats.dueTodayCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.overdueCount} overdue · {stats.dueTodayCount} today
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Enrolled Conversion</p>
          <p className="text-3xl font-bold text-emerald-700 tabular-nums mt-1">
            {stats.conversionRate}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.enrolled} of {stats.total} leads enrolled
          </p>
        </div>
      </div>

      {/* Conversion by Source + Pipeline Stages */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Conversion by Source</h2>
            <span className="text-xs text-slate-500">Enrolled / Total</span>
          </div>

          {stats.total === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Add or load leads to see source conversion metrics.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 font-medium">Source</th>
                    <th className="py-2.5 font-medium text-right">Leads</th>
                    <th className="py-2.5 font-medium text-right">Hot</th>
                    <th className="py-2.5 font-medium text-right">Enrolled</th>
                    <th className="py-2.5 font-medium text-right">Conv. Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.bySource.map((row) => (
                    <tr key={row.source}>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{row.label}</div>
                        <div className="w-full max-w-[160px] h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                          <div
                            className="h-full bg-blue-800"
                            style={{
                              width: `${
                                stats.total > 0 ? Math.round((row.total / stats.total) * 100) : 0
                              }%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="py-3 text-right tabular-nums text-slate-700">{row.total}</td>
                      <td className="py-3 text-right tabular-nums text-slate-700">{row.hot}</td>
                      <td className="py-3 text-right tabular-nums text-slate-700">{row.enrolled}</td>
                      <td className="py-3 text-right tabular-nums font-semibold text-slate-900">
                        {row.rate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Follow-ups Due List */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Follow-Ups Due</h2>
            <button
              type="button"
              onClick={onGoToActions}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:underline"
            >
              Open Queue
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.dueList.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No overdue or due-today follow-ups right now.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.dueList.map((lead) => {
                const style = labelStyles(lead.label);
                const isOverdue = lead.nextFollowUpDate < today;
                const daysSince = computeDaysSince(lead.lastContactDate);
                return (
                  <button
                    key={lead.id}
                    type="button"
                    onClick={() => onSelectLead(lead.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{lead.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {lead.courseInterest} ·{' '}
                        <span className={isOverdue ? 'text-red-700 font-medium' : 'text-blue-800'}>
                          {isOverdue ? `Overdue (${lead.nextFollowUpDate})` : 'Due today'}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-semibold tabular-nums ${style.text}`}>
                        {lead.label} · {lead.score}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {lead.lastContactDate ? `${daysSince}d ago` : 'Never'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Stage Snapshot */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Stage Breakdown
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {stats.byStage.map((st) => (
                <div key={st.stage} className="bg-slate-50 rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-500 truncate">{st.label}</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums">{st.count}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
