import fs from 'fs';
import path from 'path';
import type {
  BudgetFit,
  LeadFeaturesInput,
  LeadLabel,
  LeadSource,
  LeadStage,
  LeadUrgency,
  ModelInfo,
  ScoreResult,
  SuggestedAction,
} from '../src/types/lead.ts';

interface ModelWeightsFile {
  modelVersion: string;
  isDemoWeights: boolean;
  notice: string;
  intercept: number;
  thresholds: {
    hot: number;
    warm: number;
  };
  weights: {
    demoAttended: { weight: number; label: string };
    stage: Record<LeadStage, number>;
    budgetFit: Record<BudgetFit, number>;
    urgency: Record<LeadUrgency, number>;
    source: Record<LeadSource, number>;
    inboundReplies: { weightPerUnit: number; maxCap: number; label: string };
    daysSinceLastContact: {
      weightPerDay: number;
      baselineDays: number;
      maxCap: number;
      label: string;
    };
    contactCountPenalty: {
      threshold: number;
      weightPerExtraAttempt: number;
      label: string;
    };
  };
}

const MODEL_PATH = path.resolve(process.cwd(), 'model.json');

export function loadModelConfig(): ModelWeightsFile {
  const raw = fs.readFileSync(MODEL_PATH, 'utf-8');
  return JSON.parse(raw) as ModelWeightsFile;
}

export function getModelInfo(): ModelInfo {
  const cfg = loadModelConfig();
  return {
    modelVersion: cfg.modelVersion,
    isDemoWeights: cfg.isDemoWeights,
    notice: cfg.notice,
    thresholds: cfg.thresholds,
  };
}

export function computeDaysSince(isoDate: string): number {
  if (!isoDate) return 7;
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return 7;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((todayUtc - parsed) / 86_400_000);
  return Math.max(0, diffDays);
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

const SOURCE_LABELS: Record<LeadSource, string> = {
  walk_in: 'Walk-in enquiry',
  referral: 'Student/parent referral',
  website: 'Website form enquiry',
  instagram_ad: 'Instagram ad enquiry',
  whatsapp_inquiry: 'Direct WhatsApp enquiry',
  school_seminar: 'School seminar lead',
};

const STAGE_LABELS: Record<LeadStage, string> = {
  new: 'New enquiry',
  contacted: 'Initial contact completed',
  demo_attended: 'Demo session stage',
  fee_discussed: 'Fee structure discussed',
  enrolled: 'Already enrolled',
  lost: 'Marked lost',
};

const BUDGET_LABELS: Record<BudgetFit, string> = {
  high: 'Strong fee & batch fit',
  medium: 'Moderate fee fit',
  low: 'Fee sensitivity noted',
};

const URGENCY_LABELS: Record<LeadUrgency, string> = {
  immediate: 'Immediate batch start',
  within_month: 'Joining within 30 days',
  exploring: 'Early exploration phase',
};

export function scoreLead(input: LeadFeaturesInput): ScoreResult {
  const model = loadModelConfig();
  const w = model.weights;

  const daysSinceLastContact =
    typeof input.daysSinceLastContactOverride === 'number' &&
    Number.isFinite(input.daysSinceLastContactOverride)
      ? Math.max(0, Math.min(90, Math.round(input.daysSinceLastContactOverride)))
      : computeDaysSince(input.lastContactDate);

  const contributions: Array<{ text: string; logitDelta: number }> = [];

  // 1. Demo Attended
  const demoDelta = input.demoAttended ? w.demoAttended.weight : 0;
  if (input.demoAttended) {
    contributions.push({ text: w.demoAttended.label, logitDelta: demoDelta });
  } else {
    contributions.push({ text: 'Has not attended demo class yet', logitDelta: -0.35 });
  }

  // 2. Stage
  const stageDelta = w.stage[input.stage] ?? 0;
  if (stageDelta !== 0) {
    contributions.push({ text: STAGE_LABELS[input.stage], logitDelta: stageDelta });
  }

  // 3. Budget fit
  const budgetDelta = w.budgetFit[input.budgetFit] ?? 0;
  if (budgetDelta !== 0) {
    contributions.push({ text: BUDGET_LABELS[input.budgetFit], logitDelta: budgetDelta });
  }

  // 4. Urgency
  const urgencyDelta = w.urgency[input.urgency] ?? 0;
  if (urgencyDelta !== 0) {
    contributions.push({ text: URGENCY_LABELS[input.urgency], logitDelta: urgencyDelta });
  }

  // 5. Source
  const sourceDelta = w.source[input.source] ?? 0;
  if (sourceDelta !== 0) {
    contributions.push({ text: SOURCE_LABELS[input.source], logitDelta: sourceDelta });
  }

  // 6. Inbound replies
  const cappedReplies = Math.max(0, Math.min(w.inboundReplies.maxCap, Math.round(input.inboundReplies)));
  const repliesDelta = cappedReplies * w.inboundReplies.weightPerUnit;
  if (cappedReplies > 0) {
    contributions.push({
      text: `${cappedReplies} inbound ${cappedReplies === 1 ? 'reply' : 'replies'} received`,
      logitDelta: repliesDelta,
    });
  }

  // 7. Recency / Days since last contact
  const cappedDays = Math.min(w.daysSinceLastContact.maxCap, daysSinceLastContact);
  const effectiveGap = cappedDays - w.daysSinceLastContact.baselineDays;
  const recencyDelta = effectiveGap * w.daysSinceLastContact.weightPerDay;
  if (Math.abs(recencyDelta) >= 0.1) {
    const recencyText =
      daysSinceLastContact === 0
        ? 'Contacted today (fresh engagement)'
        : daysSinceLastContact <= 3
        ? `Recent contact (${daysSinceLastContact}d ago)`
        : `${daysSinceLastContact} days since last contact`;
    contributions.push({ text: recencyText, logitDelta: recencyDelta });
  }

  // 8. Repeated outreach without conversion penalty
  const extraAttempts = Math.max(0, Math.round(input.contactCount) - w.contactCountPenalty.threshold);
  const attemptsDelta = extraAttempts * w.contactCountPenalty.weightPerExtraAttempt;
  if (extraAttempts > 0) {
    contributions.push({
      text: `${input.contactCount} follow-up attempts logged`,
      logitDelta: attemptsDelta,
    });
  }

  // Note: for logit sum, use exact non-zero feature weights (without synthetic -0.35 for !demoAttended)
  const z =
    model.intercept +
    demoDelta +
    stageDelta +
    budgetDelta +
    urgencyDelta +
    sourceDelta +
    repliesDelta +
    recencyDelta +
    attemptsDelta;

  const probability = sigmoid(z);
  const score = Math.max(0, Math.min(100, Math.round(probability * 100)));

  let label: LeadLabel = 'Cold';
  if (score >= model.thresholds.hot) {
    label = 'Hot';
  } else if (score >= model.thresholds.warm) {
    label = 'Warm';
  }

  // Marginal probability delta for explainability
  const rankedDrivers = contributions
    .map((item) => {
      const probWithout = sigmoid(z - item.logitDelta);
      const pts = Math.round((probability - probWithout) * 100);
      return {
        text: item.text,
        absImpact: Math.abs(item.logitDelta),
        pts,
      };
    })
    .sort((a, b) => b.absImpact - a.absImpact)
    .slice(0, 3)
    .map((item) => {
      const sign = item.pts >= 0 ? `+${item.pts}` : `${item.pts}`;
      return `${item.text} (${sign} pts)`;
    });

  // Determine suggested next step
  let suggestedAction: SuggestedAction = input.preferredChannel;
  let suggestedActionReason = '';

  if (input.stage === 'enrolled' || input.stage === 'lost') {
    suggestedAction = 'wait';
    suggestedActionReason =
      input.stage === 'enrolled'
        ? 'Student is already enrolled.'
        : 'Lead is closed; reopen only if they re-enquire.';
  } else if (input.lastContactDate && daysSinceLastContact === 0 && input.contactCount > 0) {
    suggestedAction = 'wait';
    suggestedActionReason = 'Already contacted today — wait 1–2 days to avoid over-messaging.';
  } else if (label === 'Hot') {
    if (input.stage === 'fee_discussed' || input.urgency === 'immediate') {
      suggestedAction = 'call';
      suggestedActionReason = `High-intent lead (${score}/100) ready for direct counselling call.`;
    } else {
      suggestedAction = input.preferredChannel;
      suggestedActionReason = `Hot lead (${score}/100) waiting ${daysSinceLastContact}d — reach out via ${input.preferredChannel}.`;
    }
  } else if (label === 'Warm') {
    if (daysSinceLastContact >= 5) {
      suggestedAction = input.preferredChannel === 'email' ? 'email' : 'call';
      suggestedActionReason = `${daysSinceLastContact} days overdue — re-engage with a quick check-in.`;
    } else {
      suggestedAction = input.preferredChannel === 'email' ? 'email' : 'whatsapp';
      suggestedActionReason = `Warm prospect — send helpful follow-up via ${input.preferredChannel === 'email' ? 'email' : 'WhatsApp'}.`;
    }
  } else {
    if (daysSinceLastContact >= 6 || !input.lastContactDate) {
      suggestedAction = input.preferredChannel === 'email' ? 'email' : 'whatsapp';
      suggestedActionReason = `Low-touch ${input.preferredChannel === 'email' ? 'email' : 'WhatsApp'} check-in after ${daysSinceLastContact}d gap.`;
    } else {
      suggestedAction = 'wait';
      suggestedActionReason = `Cold lead contacted ${daysSinceLastContact}d ago — wait before next nudge.`;
    }
  }

  return {
    score,
    label,
    probability: Number(probability.toFixed(4)),
    logit: Number(z.toFixed(4)),
    topReasons: rankedDrivers,
    suggestedAction,
    suggestedActionReason,
    daysSinceLastContact,
    modelVersion: model.modelVersion,
    isDemoWeights: model.isDemoWeights,
  };
}
