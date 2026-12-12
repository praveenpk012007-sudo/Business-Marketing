import type {
  BudgetFit,
  LeadLanguage,
  LeadSource,
  LeadStage,
  LeadUrgency,
  PreferredChannel,
} from '../types/lead.ts';

export interface ParsedCsvLeadRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  data: {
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
  };
}

const VALID_SOURCES: LeadSource[] = [
  'walk_in',
  'referral',
  'website',
  'instagram_ad',
  'whatsapp_inquiry',
  'school_seminar',
];
const VALID_STAGES: LeadStage[] = [
  'new',
  'contacted',
  'demo_attended',
  'fee_discussed',
  'enrolled',
  'lost',
];
const VALID_BUDGETS: BudgetFit[] = ['high', 'medium', 'low'];
const VALID_URGENCIES: LeadUrgency[] = ['immediate', 'within_month', 'exploring'];
const VALID_CHANNELS: PreferredChannel[] = ['call', 'whatsapp', 'email'];
const VALID_LANGUAGES: LeadLanguage[] = ['english', 'tamil', 'tanglish'];

function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseBool(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === '1' || v === 'y';
}

function parseNonNegInt(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const n = Number(val.trim());
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n);
}

function isValidIsoDate(val: string): boolean {
  return val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function parseAndValidateLeadsCsv(csvText: string): {
  rows: ParsedCsvLeadRow[];
  headerError?: string;
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      rows: [],
      headerError: 'CSV must include a header row and at least one lead row.',
    };
  }

  const rawHeaders = matrix[0].map(normalizeHeader);
  const colIndex = (aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = rawHeaders.indexOf(alias);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxName = colIndex(['name', 'studentname', 'fullname', 'leadname']);
  const idxPhone = colIndex(['phone', 'mobile', 'phonenumber', 'contact']);
  const idxCourse = colIndex(['courseinterest', 'course', 'program', 'batch']);

  if (idxName === -1 || idxPhone === -1 || idxCourse === -1) {
    return {
      rows: [],
      headerError: 'Required CSV columns missing: name, phone, courseInterest.',
    };
  }

  const idxEmail = colIndex(['email', 'emailaddress']);
  const idxSource = colIndex(['source', 'leadsource']);
  const idxStage = colIndex(['stage', 'status']);
  const idxBudget = colIndex(['budgetfit', 'budget']);
  const idxUrgency = colIndex(['urgency']);
  const idxDemo = colIndex(['demoattended', 'demo']);
  const idxReplies = colIndex(['inboundreplies', 'replies']);
  const idxContacts = colIndex(['contactcount', 'attempts']);
  const idxLastDate = colIndex(['lastcontactdate', 'lastcontacted']);
  const idxNextDate = colIndex(['nextfollowupdate', 'followupdate']);
  const idxChannel = colIndex(['preferredchannel', 'channel']);
  const idxLanguage = colIndex(['preferredlanguage', 'language']);
  const idxNotes = colIndex(['notes', 'note', 'remarks']);

  const parsedRows: ParsedCsvLeadRow[] = [];
  const dataRows = matrix.slice(1, 201);

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const get = (idx: number) => (idx >= 0 && idx < r.length ? r[idx].trim() : '');

    const name = get(idxName).slice(0, 100);
    const phone = get(idxPhone).slice(0, 25);
    const email = get(idxEmail).slice(0, 120);
    const courseInterest = get(idxCourse).slice(0, 100);

    const rawSource = (get(idxSource).toLowerCase() || 'website') as LeadSource;
    const rawStage = (get(idxStage).toLowerCase() || 'new') as LeadStage;
    const rawBudget = (get(idxBudget).toLowerCase() || 'medium') as BudgetFit;
    const rawUrgency = (get(idxUrgency).toLowerCase() || 'within_month') as LeadUrgency;
    const rawChannel = (get(idxChannel).toLowerCase() || 'whatsapp') as PreferredChannel;
    const rawLang = (get(idxLanguage).toLowerCase() || 'english') as LeadLanguage;

    const lastContactDate = get(idxLastDate);
    const nextFollowUpDate = get(idxNextDate);
    const notes = get(idxNotes).slice(0, 500);

    const errors: string[] = [];
    if (name.length < 2) errors.push('Name must be at least 2 characters');
    if (phone.length < 7) errors.push('Phone must be at least 7 characters');
    if (courseInterest.length < 2) errors.push('Course interest is required');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Invalid email format');
    if (!VALID_SOURCES.includes(rawSource)) errors.push(`Invalid source "${rawSource}"`);
    if (!VALID_STAGES.includes(rawStage)) errors.push(`Invalid stage "${rawStage}"`);
    if (!VALID_BUDGETS.includes(rawBudget)) errors.push(`Invalid budgetFit "${rawBudget}"`);
    if (!VALID_URGENCIES.includes(rawUrgency)) errors.push(`Invalid urgency "${rawUrgency}"`);
    if (!VALID_CHANNELS.includes(rawChannel)) errors.push(`Invalid channel "${rawChannel}"`);
    if (!VALID_LANGUAGES.includes(rawLang)) errors.push(`Invalid language "${rawLang}"`);
    if (!isValidIsoDate(lastContactDate)) errors.push('lastContactDate must be YYYY-MM-DD');
    if (!isValidIsoDate(nextFollowUpDate)) errors.push('nextFollowUpDate must be YYYY-MM-DD');

    parsedRows.push({
      rowNumber: i + 2,
      valid: errors.length === 0,
      errors,
      data: {
        name,
        phone,
        email,
        courseInterest,
        source: VALID_SOURCES.includes(rawSource) ? rawSource : 'website',
        stage: VALID_STAGES.includes(rawStage) ? rawStage : 'new',
        budgetFit: VALID_BUDGETS.includes(rawBudget) ? rawBudget : 'medium',
        urgency: VALID_URGENCIES.includes(rawUrgency) ? rawUrgency : 'within_month',
        demoAttended: parseBool(get(idxDemo)),
        inboundReplies: Math.min(100, parseNonNegInt(get(idxReplies), 0)),
        contactCount: Math.min(500, parseNonNegInt(get(idxContacts), 0)),
        lastContactDate,
        nextFollowUpDate,
        preferredChannel: VALID_CHANNELS.includes(rawChannel) ? rawChannel : 'whatsapp',
        preferredLanguage: VALID_LANGUAGES.includes(rawLang) ? rawLang : 'english',
        notes,
      },
    });
  }

  return { rows: parsedRows };
}

export const SAMPLE_CSV_CONTENT = [
  'name,phone,email,courseInterest,source,stage,budgetFit,urgency,demoAttended,inboundReplies,contactCount,lastContactDate,nextFollowUpDate,preferredChannel,preferredLanguage,notes',
  'Kavya Natarajan,+91 98412 33445,kavya.n@example.com,NEET 2027 Foundation,referral,demo_attended,high,immediate,true,2,2,2026-12-09,2026-12-12,call,tanglish,Attended biology demo with parent; asked about weekend test series.',
  'Suresh Babu,+91 97890 11223,suresh.b@example.com,TNPSC Group 2 Integrated,walk_in,contacted,medium,within_month,false,1,1,2026-12-06,2026-12-12,whatsapp,tamil,Looking for morning batch near Tambaram branch.',
  'Meera Krishnan,+91 99405 66778,,IELTS Academic Intensive,instagram_ad,new,low,exploring,false,0,0,,2026-12-13,whatsapp,english,Enquired via Instagram DM about online evening classes.',
].join('\n');
