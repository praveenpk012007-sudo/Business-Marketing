import type {
  ActivityChannel,
  ActivityOutcome,
  BudgetFit,
  LeadLanguage,
  LeadSource,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
} from '../types/lead.ts';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface DemoLeadSeed {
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
  initialActivities?: Array<{
    channel: ActivityChannel;
    outcome: ActivityOutcome;
    summary: string;
    language: LeadLanguage | 'none';
  }>;
}

export function getDemoLeadsSeed(): DemoLeadSeed[] {
  return [
    {
      name: 'Ananya Sundaram',
      phone: '+91 98401 44120',
      email: 'ananya.s@example.com',
      courseInterest: 'NEET 2027 Long-Term',
      source: 'referral',
      stage: 'fee_discussed',
      budgetFit: 'high',
      urgency: 'immediate',
      demoAttended: true,
      inboundReplies: 3,
      contactCount: 3,
      lastContactDate: isoDaysAgo(4),
      nextFollowUpDate: isoDaysAgo(0),
      preferredChannel: 'call',
      preferredLanguage: 'tanglish',
      notes: 'Referred by alumni Harish. Parent liked the Physics faculty demo and asked for syllabus copy.',
      initialActivities: [
        {
          channel: 'call',
          outcome: 'connected',
          summary: 'Spoke with parent after Physics demo class; shared syllabus PDF on WhatsApp.',
          language: 'tanglish',
        },
      ],
    },
    {
      name: 'Vigneshwaran R',
      phone: '+91 94431 78210',
      email: 'vignesh.r@example.com',
      courseInterest: 'TNPSC Group 2 & 2A',
      source: 'walk_in',
      stage: 'demo_attended',
      budgetFit: 'high',
      urgency: 'immediate',
      demoAttended: true,
      inboundReplies: 2,
      contactCount: 2,
      lastContactDate: isoDaysAgo(3),
      nextFollowUpDate: isoDaysAgo(0),
      preferredChannel: 'whatsapp',
      preferredLanguage: 'tamil',
      notes: 'Visited centre for Tamil Nadu history demo. Prefers morning 7 AM batch.',
      initialActivities: [
        {
          channel: 'whatsapp',
          outcome: 'replied',
          summary: 'Confirmed interest in morning batch and requested weekly test schedule.',
          language: 'tamil',
        },
      ],
    },
    {
      name: 'Rohan Deshmukh',
      phone: '+91 98842 19034',
      email: 'rohan.d@example.com',
      courseInterest: 'JEE Main & Advanced',
      source: 'school_seminar',
      stage: 'contacted',
      budgetFit: 'medium',
      urgency: 'within_month',
      demoAttended: false,
      inboundReplies: 1,
      contactCount: 1,
      lastContactDate: isoDaysAgo(6),
      nextFollowUpDate: isoDaysAgo(1),
      preferredChannel: 'call',
      preferredLanguage: 'english',
      notes: 'Met at Velammal career seminar; wants weekend Math & Chemistry demo slot.',
    },
    {
      name: 'Divya Bharathi K',
      phone: '+91 97908 55219',
      email: 'divya.bk@example.com',
      courseInterest: 'Class 12 CBSE PCM',
      source: 'whatsapp_inquiry',
      stage: 'demo_attended',
      budgetFit: 'medium',
      urgency: 'immediate',
      demoAttended: true,
      inboundReplies: 1,
      contactCount: 2,
      lastContactDate: isoDaysAgo(5),
      nextFollowUpDate: isoDaysAgo(0),
      preferredChannel: 'whatsapp',
      preferredLanguage: 'tanglish',
      notes: 'Attended online Math demo; parent comparing commute time vs online hybrid.',
    },
    {
      name: 'Praveen Raj M',
      phone: '+91 96001 87412',
      email: '',
      courseInterest: 'Full-Stack Web Bootcamp',
      source: 'website',
      stage: 'new',
      budgetFit: 'medium',
      urgency: 'within_month',
      demoAttended: false,
      inboundReplies: 0,
      contactCount: 0,
      lastContactDate: '',
      nextFollowUpDate: isoDaysAgo(0),
      preferredChannel: 'whatsapp',
      preferredLanguage: 'tanglish',
      notes: 'Final-year BCA student looking for placement-focused React & Node training.',
    },
    {
      name: 'Nithya Lakshmi S',
      phone: '+91 91765 30981',
      email: 'nithya.s@example.com',
      courseInterest: 'IELTS Academic 7.5+',
      source: 'instagram_ad',
      stage: 'contacted',
      budgetFit: 'low',
      urgency: 'exploring',
      demoAttended: false,
      inboundReplies: 0,
      contactCount: 3,
      lastContactDate: isoDaysAgo(9),
      nextFollowUpDate: isoDaysAgo(2),
      preferredChannel: 'email',
      preferredLanguage: 'english',
      notes: 'Planning UK intake next year; asked for flexible weekday evening timings.',
    },
    {
      name: 'Karthikeyan P',
      phone: '+91 98409 61204',
      email: 'karthik.p@example.com',
      courseInterest: 'NEET 2027 Weekend Batch',
      source: 'walk_in',
      stage: 'enrolled',
      budgetFit: 'high',
      urgency: 'immediate',
      demoAttended: true,
      inboundReplies: 3,
      contactCount: 3,
      lastContactDate: isoDaysAgo(2),
      nextFollowUpDate: '',
      preferredChannel: 'call',
      preferredLanguage: 'tamil',
      notes: 'Completed admission formalities after attending Biology & Chemistry demo.',
    },
    {
      name: 'Shruti Venkat',
      phone: '+91 99620 44890',
      email: 'shruti.v@example.com',
      courseInterest: 'Banking & SSC CGL',
      source: 'instagram_ad',
      stage: 'contacted',
      budgetFit: 'low',
      urgency: 'exploring',
      demoAttended: false,
      inboundReplies: 0,
      contactCount: 5,
      lastContactDate: isoDaysAgo(14),
      nextFollowUpDate: isoDaysFromNow(2),
      preferredChannel: 'whatsapp',
      preferredLanguage: 'english',
      notes: 'Responded once last month; currently focused on college semester exams.',
    },
  ];
}
