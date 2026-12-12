import React, { useMemo, useState } from 'react';
import {
  Database,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeDaysSince,
  labelStyles,
  SOURCE_LABELS,
  STAGE_LABELS,
} from '../lib/formatters.ts';
import type { LeadLabel, LeadRecord, LeadSource, LeadStage } from '../types/lead.ts';

interface LeadsScreenProps {
  leads: LeadRecord[];
  loading: boolean;
  error: string | null;
  seedingDemo: boolean;
  onAddLead: () => void;
  onEditLead: (lead: LeadRecord) => void;
  onOpenCsv: () => void;
  onSelectLead: (leadId: string) => void;
  onDeleteLead: (lead: LeadRecord) => Promise<void>;
  onSeedDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
}

export function LeadsScreen({
  leads,
  loading,
  error,
  seedingDemo,
  onAddLead,
  onEditLead,
  onOpenCsv,
  onSelectLead,
  onDeleteLead,
  onSeedDemo,
  onClearDemo,
}: LeadsScreenProps) {
  const [search, setSearch] = useState('');
  const [labelFilter, setLabelFilter] = useState<'all' | LeadLabel>('all');
  const [stageFilter, setStageFilter] = useState<'all' | LeadStage>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | LeadSource>('all');
  const [dataTypeFilter, setDataTypeFilter] = useState<'all' | 'real' | 'demo'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const hasDemoLeads = useMemo(() => leads.some((l) => l.isDemo), [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((lead) => {
        if (labelFilter !== 'all' && lead.label !== labelFilter) return false;
        if (stageFilter !== 'all' && lead.stage !== stageFilter) return false;
        if (sourceFilter !== 'all' && lead.source !== sourceFilter) return false;
        if (dataTypeFilter === 'real' && lead.isDemo) return false;
        if (dataTypeFilter === 'demo' && !lead.isDemo) return false;
        if (q) {
          const hay = `${lead.name} ${lead.phone} ${lead.courseInterest} ${lead.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.score - a.score);
  }, [leads, search, labelFilter, stageFilter, sourceFilter, dataTypeFilter]);

  const handleDelete = async (e: React.MouseEvent, lead: LeadRecord) => {
    e.stopPropagation();
    setDeletingId(lead.id);
    try {
      await onDeleteLead(lead);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Leads Directory</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add enquiries by form or CSV upload, search records, and review conversion scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!hasDemoLeads ? (
            <button
              type="button"
              disabled={seedingDemo}
              onClick={onSeedDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              {seedingDemo ? 'Loading Demo Leads...' : 'Load Sample Demo Leads'}
            </button>
          ) : (
            <button
              type="button"
              disabled={seedingDemo}
              onClick={onClearDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              Clear Demo Data
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={onAddLead}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Lead
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-4">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, course, or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'Hot', 'Warm', 'Cold'] as const).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setLabelFilter(lbl)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    labelFilter === lbl
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lbl === 'all' ? 'All Scores' : lbl}
                </button>
              ))}
            </div>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'all' | LeadStage)}
              aria-label="Filter by stage"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="all">All Stages</option>
              {(Object.keys(STAGE_LABELS) as LeadStage[]).map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st]}
                </option>
              ))}
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | LeadSource)}
              aria-label="Filter by source"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="all">All Sources</option>
              {(Object.keys(SOURCE_LABELS) as LeadSource[]).map((src) => (
                <option key={src} value={src}>
                  {SOURCE_LABELS[src]}
                </option>
              ))}
            </select>

            <select
              value={dataTypeFilter}
              onChange={(e) => setDataTypeFilter(e.target.value as 'all' | 'real' | 'demo')}
              aria-label="Filter demo vs real leads"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="all">Real + Demo</option>
              <option value="real">Real Leads Only</option>
              <option value="demo">Demo Data Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="p-4 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-slate-200 rounded w-44" />
                <div className="h-3 bg-slate-100 rounded w-64" />
              </div>
              <div className="h-5 bg-slate-200 rounded w-16" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && leads.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">No leads in your workspace yet</h2>
            <p className="text-sm text-slate-600">
              Add your first student enquiry manually, import a CSV list, or load 8 sample coaching
              centre leads (marked as demo data) to test scoring and follow-up drafts.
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

      {/* No filter match */}
      {!loading && leads.length > 0 && filteredLeads.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">No leads match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setLabelFilter('all');
              setStageFilter('all');
              setSourceFilter('all');
              setDataTypeFilter('all');
            }}
            className="px-3.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Populated Leads Table (desktop) & Cards (mobile) */}
      {!loading && filteredLeads.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Student &amp; Course</th>
                  <th className="py-3 px-4 font-medium">Stage &amp; Source</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium text-right">Last Contact</th>
                  <th className="py-3 px-4 font-medium">Next Step</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((lead) => {
                  const style = labelStyles(lead.label);
                  const daysSince = computeDaysSince(lead.lastContactDate);
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead.id)}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{lead.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{lead.courseInterest}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{lead.phone}</span>
                          {lead.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-700 font-medium">Demo data</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{STAGE_LABELS[lead.stage]}</div>
                        <div className="text-slate-500 mt-0.5">{SOURCE_LABELS[lead.source]}</div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span className={`font-semibold ${style.text}`}>
                          {lead.label} · {lead.score}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-600 tabular-nums">
                        {lead.lastContactDate ? `${daysSince}d ago` : 'Never'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 capitalize">
                        {lead.suggestedAction}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div
                          className="inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onEditLead(lead)}
                            aria-label={`Edit ${lead.name}`}
                            className="p-1.5 text-slate-500 hover:text-blue-800 hover:bg-blue-50 rounded-md transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === lead.id}
                            onClick={(e) => handleDelete(e, lead)}
                            aria-label={`Delete ${lead.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredLeads.map((lead) => {
              const style = labelStyles(lead.label);
              const daysSince = computeDaysSince(lead.lastContactDate);
              return (
                <div
                  key={lead.id}
                  onClick={() => onSelectLead(lead.id)}
                  className="p-4 space-y-2 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{lead.name}</p>
                      <p className="text-xs text-slate-600">{lead.courseInterest}</p>
                    </div>
                    <span className={`text-xs font-semibold tabular-nums ${style.text}`}>
                      {lead.label} · {lead.score}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span>{STAGE_LABELS[lead.stage]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{SOURCE_LABELS[lead.source]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {lead.lastContactDate ? `${daysSince}d ago` : 'Never contacted'}
                    </span>
                    {lead.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-blue-700 font-medium">Demo data</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
