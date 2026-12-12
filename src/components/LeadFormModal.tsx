import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { LeadFormInput } from '../lib/leadsService.ts';
import type {
  BudgetFit,
  LeadLanguage,
  LeadRecord,
  LeadSource,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
} from '../types/lead.ts';
import { todayIsoDate } from '../lib/formatters.ts';

interface LeadFormModalProps {
  existingLead?: LeadRecord | null;
  onClose: () => void;
  onSubmit: (input: LeadFormInput) => Promise<void>;
}

export function LeadFormModal({ existingLead, onClose, onSubmit }: LeadFormModalProps) {
  const [name, setName] = useState(existingLead?.name ?? '');
  const [phone, setPhone] = useState(existingLead?.phone ?? '');
  const [email, setEmail] = useState(existingLead?.email ?? '');
  const [courseInterest, setCourseInterest] = useState(existingLead?.courseInterest ?? '');
  const [source, setSource] = useState<LeadSource>(existingLead?.source ?? 'walk_in');
  const [stage, setStage] = useState<LeadStage>(existingLead?.stage ?? 'new');
  const [budgetFit, setBudgetFit] = useState<BudgetFit>(existingLead?.budgetFit ?? 'medium');
  const [urgency, setUrgency] = useState<LeadUrgency>(existingLead?.urgency ?? 'within_month');
  const [demoAttended, setDemoAttended] = useState<boolean>(existingLead?.demoAttended ?? false);
  const [inboundReplies, setInboundReplies] = useState<number>(existingLead?.inboundReplies ?? 0);
  const [contactCount, setContactCount] = useState<number>(existingLead?.contactCount ?? 0);
  const [lastContactDate, setLastContactDate] = useState<string>(existingLead?.lastContactDate ?? '');
  const [nextFollowUpDate, setNextFollowUpDate] = useState<string>(
    existingLead?.nextFollowUpDate ?? todayIsoDate()
  );
  const [preferredChannel, setPreferredChannel] = useState<PreferredChannel>(
    existingLead?.preferredChannel ?? 'whatsapp'
  );
  const [preferredLanguage, setPreferredLanguage] = useState<LeadLanguage>(
    existingLead?.preferredLanguage ?? 'english'
  );
  const [notes, setNotes] = useState<string>(existingLead?.notes ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isClosedStage =
    existingLead && (existingLead.stage === 'enrolled' || existingLead.stage === 'lost');

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = 'Enter full name (at least 2 characters).';
    if (phone.trim().length < 7) nextErrors.phone = 'Enter a valid phone number (7+ characters).';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address or leave blank.';
    }
    if (courseInterest.trim().length < 2) {
      nextErrors.courseInterest = 'Enter the course or batch the student enquired about.';
    }
    if (lastContactDate && !/^\d{4}-\d{2}-\d{2}$/.test(lastContactDate)) {
      nextErrors.lastContactDate = 'Use YYYY-MM-DD format.';
    }
    if (nextFollowUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUpDate)) {
      nextErrors.nextFollowUpDate = 'Use YYYY-MM-DD format.';
    }
    if (notes.length > 500) {
      nextErrors.notes = 'Keep notes within 500 characters.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        courseInterest: courseInterest.trim(),
        source,
        stage,
        budgetFit,
        urgency,
        demoAttended,
        inboundReplies,
        contactCount,
        lastContactDate,
        nextFollowUpDate,
        preferredChannel,
        preferredLanguage,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save lead.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {existingLead ? 'Edit Lead Details' : 'Add New Lead'}
            </h2>
            <p className="text-xs text-slate-500">
              Score and next-step recommendation are computed on the server from model.json.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {submitError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg p-3">
              {submitError}
            </div>
          )}

          {isClosedStage && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg p-3">
              This lead is currently marked <strong>{existingLead.stage}</strong>. Change the stage to an
              active stage to reopen and edit other details.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Student Name *</label>
              <input
                type="text"
                value={name}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Karthik Subramanian"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone / WhatsApp *</label>
              <input
                type="tel"
                value={phone}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98401 23456"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Course Interest *</label>
              <input
                type="text"
                value={courseInterest}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setCourseInterest(e.target.value)}
                placeholder="e.g. NEET 2027 Foundation"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.courseInterest && (
                <p className="text-xs text-red-600 mt-1">{errors.courseInterest}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email (optional)</label>
              <input
                type="email"
                value={email}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Enquiry Source</label>
              <select
                value={source}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setSource(e.target.value as LeadSource)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="walk_in">Walk-in</option>
                <option value="referral">Referral</option>
                <option value="whatsapp_inquiry">WhatsApp Inquiry</option>
                <option value="school_seminar">School Seminar</option>
                <option value="website">Website Form</option>
                <option value="instagram_ad">Instagram Ad</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pipeline Stage</label>
              <select
                value={stage}
                onChange={(e) => {
                  const val = e.target.value as LeadStage;
                  setStage(val);
                  if (val === 'demo_attended') setDemoAttended(true);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="demo_attended">Demo Attended</option>
                <option value="fee_discussed">Fee Discussed</option>
                <option value="enrolled">Enrolled</option>
                <option value="lost">Lost</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fee / Budget Fit</label>
              <select
                value={budgetFit}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setBudgetFit(e.target.value as BudgetFit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="high">High fit</option>
                <option value="medium">Medium fit</option>
                <option value="low">Low fit</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Joining Urgency</label>
              <select
                value={urgency}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setUrgency(e.target.value as LeadUrgency)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="immediate">Immediate</option>
                <option value="within_month">Within 30 days</option>
                <option value="exploring">Exploring</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Channel</label>
              <select
                value={preferredChannel}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setPreferredChannel(e.target.value as PreferredChannel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="call">Phone Call</option>
                <option value="email">Email</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Language</label>
              <select
                value={preferredLanguage}
                disabled={Boolean(isClosedStage)}
                onChange={(e) => setPreferredLanguage(e.target.value as LeadLanguage)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="english">English</option>
                <option value="tamil">Tamil</option>
                <option value="tanglish">Tanglish</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Inbound Replies</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={Boolean(isClosedStage)}
                value={inboundReplies}
                onChange={(e) => setInboundReplies(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
            </div>

            {!existingLead && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Past Attempts</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={contactCount}
                  onChange={(e) => setContactCount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Last Contact Date</label>
              <input
                type="date"
                disabled={Boolean(isClosedStage)}
                value={lastContactDate}
                onChange={(e) => setLastContactDate(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.lastContactDate && (
                <p className="text-xs text-red-600 mt-1">{errors.lastContactDate}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Next Follow-Up Due</label>
              <input
                type="date"
                disabled={Boolean(isClosedStage)}
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              />
              {errors.nextFollowUpDate && (
                <p className="text-xs text-red-600 mt-1">{errors.nextFollowUpDate}</p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={demoAttended}
              disabled={Boolean(isClosedStage)}
              onChange={(e) => setDemoAttended(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-800 focus:ring-blue-700"
            />
            <span>Student / parent attended a demo class or counselling session</span>
          </label>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">Counsellor Notes</label>
              <span className="text-xs text-slate-400 tabular-nums">{notes.length}/500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              disabled={Boolean(isClosedStage)}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Saved context used by follow-up drafts (e.g., preferred batch timing, parent questions)..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
            />
            {errors.notes && <p className="text-xs text-red-600 mt-1">{errors.notes}</p>}
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Scoring & Saving...' : existingLead ? 'Save Changes' : 'Add & Score Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
