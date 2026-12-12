import type {
  ActivityChannel,
  ActivityOutcome,
  BudgetFit,
  LeadLabel,
  LeadLanguage,
  LeadSource,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
  SuggestedAction,
} from '../types/lead.ts';

export const SOURCE_LABELS: Record<LeadSource, string> = {
  walk_in: 'Walk-in',
  referral: 'Referral',
  website: 'Website',
  instagram_ad: 'Instagram Ad',
  whatsapp_inquiry: 'WhatsApp',
  school_seminar: 'School Seminar',
};

export const STAGE_LABELS: Record<LeadStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  demo_attended: 'Demo Attended',
  fee_discussed: 'Fee Discussed',
  enrolled: 'Enrolled',
  lost: 'Lost',
};

export const BUDGET_LABELS: Record<BudgetFit, string> = {
  high: 'High fit',
  medium: 'Medium fit',
  low: 'Low fit',
};

export const URGENCY_LABELS: Record<LeadUrgency, string> = {
  immediate: 'Immediate',
  within_month: 'Within 30 days',
  exploring: 'Exploring',
};

export const CHANNEL_LABELS: Record<PreferredChannel, string> = {
  call: 'Call',
  whatsapp: 'WhatsApp',
  email: 'Email',
};

export const SUGGESTED_ACTION_LABELS: Record<SuggestedAction, string> = {
  call: 'Call now',
  whatsapp: 'WhatsApp',
  email: 'Email',
  wait: 'Wait',
};

export const LANGUAGE_LABELS: Record<LeadLanguage, string> = {
  english: 'English',
  tamil: 'Tamil (தமிழ்)',
  tanglish: 'Tanglish',
};

export const OUTCOME_LABELS: Record<ActivityOutcome, string> = {
  connected: 'Connected',
  no_answer: 'No answer',
  replied: 'Lead replied',
  sent_followup: 'Follow-up sent',
  demo_booked: 'Demo booked',
  note: 'Staff note',
};

export const ACTIVITY_CHANNEL_LABELS: Record<ActivityChannel, string> = {
  call: 'Phone Call',
  whatsapp: 'WhatsApp',
  email: 'Email',
  note: 'Internal Note',
};

export function computeDaysSince(isoDate: string): number {
  if (!isoDate) return 7;
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return 7;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.floor((todayUtc - parsed) / 86_400_000));
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function labelStyles(label: LeadLabel): { text: string; bg: string; border: string } {
  switch (label) {
    case 'Hot':
      return { text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' };
    case 'Warm':
      return { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' };
    case 'Cold':
      return { text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' };
  }
}

export function formatFirestoreTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
}
