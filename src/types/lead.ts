export type LeadSource =
  | 'walk_in'
  | 'referral'
  | 'website'
  | 'instagram_ad'
  | 'whatsapp_inquiry'
  | 'school_seminar';

export type LeadStage =
  | 'new'
  | 'contacted'
  | 'demo_attended'
  | 'fee_discussed'
  | 'enrolled'
  | 'lost';

export type BudgetFit = 'high' | 'medium' | 'low';
export type LeadUrgency = 'immediate' | 'within_month' | 'exploring';
export type PreferredChannel = 'call' | 'whatsapp' | 'email';
export type SuggestedAction = 'call' | 'whatsapp' | 'email' | 'wait';
export type LeadLanguage = 'english' | 'tamil' | 'tanglish';
export type LeadLabel = 'Hot' | 'Warm' | 'Cold';

export type ActivityChannel = 'call' | 'whatsapp' | 'email' | 'note';
export type ActivityOutcome =
  | 'connected'
  | 'no_answer'
  | 'replied'
  | 'sent_followup'
  | 'demo_booked'
  | 'note';

export interface LeadFeaturesInput {
  source: LeadSource;
  stage: LeadStage;
  budgetFit: BudgetFit;
  urgency: LeadUrgency;
  demoAttended: boolean;
  inboundReplies: number;
  contactCount: number;
  lastContactDate: string;
  preferredChannel: PreferredChannel;
  daysSinceLastContactOverride?: number;
}

export interface ScoreResult {
  score: number;
  label: LeadLabel;
  probability: number;
  logit: number;
  topReasons: string[];
  suggestedAction: SuggestedAction;
  suggestedActionReason: string;
  daysSinceLastContact: number;
  modelVersion: string;
  isDemoWeights: boolean;
}

export interface LeadRecord {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  courseInterest: string;
  source: LeadSource;
  stage: LeadStage;
  budgetFit: BudgetFit;
  urgency: LeadUrgency;
  demoAttended: boolean;
  inboundReplies: number;
  contactCount: number;
  lastContactDate: string;
  nextFollowUpDate: string;
  preferredChannel: PreferredChannel;
  preferredLanguage: LeadLanguage;
  notes: string;
  isDemo: boolean;
  score: number;
  label: LeadLabel;
  topReasons: string[];
  suggestedAction: SuggestedAction;
  suggestedActionReason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadActivityRecord {
  id: string;
  ownerId: string;
  leadId: string;
  channel: ActivityChannel;
  outcome: ActivityOutcome;
  summary: string;
  draftReviewed: boolean;
  language: LeadLanguage | 'none';
  createdAt?: unknown;
}

export interface DraftFollowupRequest {
  leadName: string;
  courseInterest: string;
  stage: LeadStage;
  source: LeadSource;
  demoAttended: boolean;
  preferredChannel: PreferredChannel;
  language: LeadLanguage;
  channel: PreferredChannel;
  notes: string;
  daysSinceLastContact: number;
  centreName?: string;
}

export interface DraftFollowupResponse {
  subject: string;
  message: string;
  usedFacts: string[];
  generationSource: 'gemini' | 'template';
  fallbackReason?: string;
}

export interface ModelInfo {
  modelVersion: string;
  isDemoWeights: boolean;
  notice: string;
  thresholds: {
    hot: number;
    warm: number;
  };
}
