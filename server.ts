import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getModelInfo, scoreLead } from './server/scoring.ts';
import { buildTemplateDraft } from './server/templates.ts';
import type {
  DraftFollowupRequest,
  DraftFollowupResponse,
  LeadFeaturesInput,
} from './src/types/lead.ts';

interface AuthenticatedRequest extends Request {
  uid?: string;
  userEmail?: string;
}

const PORT = Number(process.env.PORT || 3000);
const CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');

let firebaseProjectId = '';
if (fs.existsSync(CONFIG_PATH)) {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8')) as { projectId?: string };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

if (firebaseProjectId) {
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId });
  void adminApp;
}

const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!firebaseProjectId) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }

  try {
    const decoded = await getAuth().verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email account is required.' });
      return;
    }
    req.uid = decoded.uid;
    req.userEmail = decoded.email || '';
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

const VALID_SOURCES = new Set([
  'walk_in',
  'referral',
  'website',
  'instagram_ad',
  'whatsapp_inquiry',
  'school_seminar',
]);
const VALID_STAGES = new Set([
  'new',
  'contacted',
  'demo_attended',
  'fee_discussed',
  'enrolled',
  'lost',
]);
const VALID_BUDGETS = new Set(['high', 'medium', 'low']);
const VALID_URGENCIES = new Set(['immediate', 'within_month', 'exploring']);
const VALID_CHANNELS = new Set(['call', 'whatsapp', 'email']);
const VALID_LANGUAGES = new Set(['english', 'tamil', 'tanglish']);

function validateLeadFeatures(body: unknown): LeadFeaturesInput | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (
    typeof b.source !== 'string' ||
    !VALID_SOURCES.has(b.source) ||
    typeof b.stage !== 'string' ||
    !VALID_STAGES.has(b.stage) ||
    typeof b.budgetFit !== 'string' ||
    !VALID_BUDGETS.has(b.budgetFit) ||
    typeof b.urgency !== 'string' ||
    !VALID_URGENCIES.has(b.urgency) ||
    typeof b.demoAttended !== 'boolean' ||
    typeof b.preferredChannel !== 'string' ||
    !VALID_CHANNELS.has(b.preferredChannel)
  ) {
    return null;
  }

  const inboundReplies = Number(b.inboundReplies ?? 0);
  const contactCount = Number(b.contactCount ?? 0);
  if (
    !Number.isFinite(inboundReplies) ||
    inboundReplies < 0 ||
    inboundReplies > 100 ||
    !Number.isFinite(contactCount) ||
    contactCount < 0 ||
    contactCount > 500
  ) {
    return null;
  }

  const lastContactDate = typeof b.lastContactDate === 'string' ? b.lastContactDate.slice(0, 10) : '';
  const override =
    typeof b.daysSinceLastContactOverride === 'number' && Number.isFinite(b.daysSinceLastContactOverride)
      ? b.daysSinceLastContactOverride
      : undefined;

  return {
    source: b.source as LeadFeaturesInput['source'],
    stage: b.stage as LeadFeaturesInput['stage'],
    budgetFit: b.budgetFit as LeadFeaturesInput['budgetFit'],
    urgency: b.urgency as LeadFeaturesInput['urgency'],
    demoAttended: b.demoAttended,
    inboundReplies: Math.round(inboundReplies),
    contactCount: Math.round(contactCount),
    lastContactDate,
    preferredChannel: b.preferredChannel as LeadFeaturesInput['preferredChannel'],
    daysSinceLastContactOverride: override,
  };
}

function validateDraftRequest(body: unknown): DraftFollowupRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (
    typeof b.leadName !== 'string' ||
    b.leadName.trim().length < 1 ||
    b.leadName.trim().length > 100 ||
    typeof b.courseInterest !== 'string' ||
    b.courseInterest.trim().length < 1 ||
    b.courseInterest.trim().length > 100 ||
    typeof b.stage !== 'string' ||
    !VALID_STAGES.has(b.stage) ||
    typeof b.source !== 'string' ||
    !VALID_SOURCES.has(b.source) ||
    typeof b.demoAttended !== 'boolean' ||
    typeof b.preferredChannel !== 'string' ||
    !VALID_CHANNELS.has(b.preferredChannel) ||
    typeof b.language !== 'string' ||
    !VALID_LANGUAGES.has(b.language) ||
    typeof b.channel !== 'string' ||
    !VALID_CHANNELS.has(b.channel)
  ) {
    return null;
  }

  const notes = typeof b.notes === 'string' ? b.notes.slice(0, 500) : '';
  const days = Number(b.daysSinceLastContact ?? 0);
  const centreName = typeof b.centreName === 'string' ? b.centreName.slice(0, 120) : undefined;

  return {
    leadName: b.leadName.trim(),
    courseInterest: b.courseInterest.trim(),
    stage: b.stage as DraftFollowupRequest['stage'],
    source: b.source as DraftFollowupRequest['source'],
    demoAttended: b.demoAttended,
    preferredChannel: b.preferredChannel as DraftFollowupRequest['preferredChannel'],
    language: b.language as DraftFollowupRequest['language'],
    channel: b.channel as DraftFollowupRequest['channel'],
    notes,
    daysSinceLastContact: Number.isFinite(days) ? Math.max(0, Math.min(365, Math.round(days))) : 0,
    centreName,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: getModelInfo() });
  });

  app.get('/api/model-info', requireAuth, (_req, res) => {
    try {
      res.json(getModelInfo());
    } catch (err) {
      console.error('Failed to load model.json:', err);
      res.status(500).json({ error: 'Unable to read model.json configuration.' });
    }
  });

  app.post('/api/score', requireAuth, (req, res) => {
    const input = validateLeadFeatures(req.body);
    if (!input) {
      res.status(400).json({ error: 'Invalid lead features payload.' });
      return;
    }
    try {
      const result = scoreLead(input);
      res.json(result);
    } catch (err) {
      console.error('Scoring error:', err);
      res.status(500).json({ error: 'Failed to score lead using model.json.' });
    }
  });

  app.post('/api/score/batch', requireAuth, (req, res) => {
    const items = (req.body as { items?: unknown[] })?.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > 200) {
      res.status(400).json({ error: 'Provide between 1 and 200 items for batch scoring.' });
      return;
    }

    const results = [];
    for (let i = 0; i < items.length; i++) {
      const parsed = validateLeadFeatures(items[i]);
      if (!parsed) {
        res.status(400).json({ error: `Invalid lead features at index ${i}.` });
        return;
      }
      results.push(scoreLead(parsed));
    }
    res.json({ results });
  });

  app.post('/api/draft-followup', requireAuth, async (req, res) => {
    const payload = validateDraftRequest(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Invalid follow-up draft request.' });
      return;
    }

    if (!ai) {
      const fallback = buildTemplateDraft(payload, 'Gemini API key is not configured on the server.');
      res.json(fallback);
      return;
    }

    try {
      const languageGuide =
        payload.language === 'tamil'
          ? 'Write in natural, polite Tamil script (தமிழ்). Keep the course name clear.'
          : payload.language === 'tanglish'
          ? 'Write in natural conversational Tanglish (polite Tamil written in English letters, e.g., "Vanakkam", "sollunga", "irukku").'
          : 'Write in clear, warm, professional English.';

      const channelGuide =
        payload.channel === 'call'
          ? 'This is a short phone call opening script (2-4 spoken sentences).'
          : payload.channel === 'whatsapp'
          ? 'This is a concise WhatsApp message (2-4 short sentences, no spammy emojis).'
          : 'This is a polite, concise email with a clear subject line and body.';

      const savedDetailsJson = JSON.stringify({
        leadName: payload.leadName,
        courseInterest: payload.courseInterest,
        stage: payload.stage,
        source: payload.source,
        demoAttended: payload.demoAttended,
        daysSinceLastContact: payload.daysSinceLastContact,
        centreName: payload.centreName || 'our coaching centre',
        staffNotes: payload.notes || 'None',
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Draft a coaching centre follow-up message using ONLY these saved lead details:\n${savedDetailsJson}`,
        config: {
          systemInstruction: [
            'You are a careful coaching centre admissions assistant drafting follow-up messages for human review.',
            languageGuide,
            channelGuide,
            'STRICT GROUNDING RULES:',
            '1. Use ONLY facts explicitly present in the provided saved lead details.',
            '2. NEVER invent or mention any fee amounts, discounts, scholarship percentages, seat counts, batch start dates, or times unless explicitly written inside staffNotes.',
            '3. If scheduling is needed, ask the student/parent for their preferred timing instead of making up dates.',
            '4. List only the exact saved fields you referenced in usedFacts.',
          ].join('\n'),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: {
                type: Type.STRING,
                description: 'Short subject line (useful for email or call topic).',
              },
              message: {
                type: Type.STRING,
                description: 'The follow-up message body in the requested language.',
              },
              usedFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of saved lead facts used in the message.',
              },
            },
            required: ['subject', 'message', 'usedFacts'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        subject?: string;
        message?: string;
        usedFacts?: string[];
      };

      if (!parsed.message || typeof parsed.message !== 'string') {
        throw new Error('Incomplete Gemini response payload.');
      }

      const result: DraftFollowupResponse = {
        subject: parsed.subject || `Follow-up: ${payload.courseInterest}`,
        message: parsed.message.trim(),
        usedFacts: Array.isArray(parsed.usedFacts) ? parsed.usedFacts.slice(0, 6) : [],
        generationSource: 'gemini',
      };
      res.json(result);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Gemini request failed';
      console.error('Gemini follow-up generation failed, falling back to template:', reason);
      const fallback = buildTemplateDraft(payload, 'AI generation unavailable — switched to safe template.');
      res.json(fallback);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LeadSense server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LeadSense server:', err);
  process.exit(1);
});
