# LeadSense

LeadSense is a lead scoring and multilingual follow-up assistant built for coaching centres. It helps admissions staff see **whom to contact today, why, and what to say**.

## Core Screens

1. **Today's Actions**: Ranks active leads by logistic regression score and days since last contact, showing a suggested next step (`call`, `whatsapp`, `email`, or `wait`).
2. **Leads**: Add enquiries via a validated form or bulk CSV upload (with downloadable sample template and row-level validation preview), plus search and filters.
3. **Lead Detail**: Displays the `0–100` score, `Hot` / `Warm` / `Cold` label, top 3 score drivers, contact history timeline, an interactive **What-If** simulator, and an AI follow-up drafter.
4. **Dashboard**: Summarizes lead counts, conversion rates by enquiry source, stage distribution, and overdue/due-today follow-ups.

## Logistic Regression Scoring (`model.json`)

LeadSense never asks an LLM to guess conversion scores. Scores (`0–100`), labels (`Hot`, `Warm`, `Cold`), and top 3 reasons are computed deterministically on the Node.js server in `server/scoring.ts` using weights loaded from `/model.json`.

Currently, `/model.json` ships with **clearly labelled demo weights** (`"isDemoWeights": true`). To use your coaching centre's trained model:
1. Train a logistic regression classifier on your historical enquiry-to-enrollment data.
2. Replace `intercept`, `thresholds`, and `weights` in `model.json`, and set `"isDemoWeights": false`.
3. Restart the server.

## Multilingual Follow-Up Drafting

- Calls `@google/genai` (`gemini-4-hydrogen`) strictly on the server via `/api/draft-followup`.
- Drafts messages in **English**, **Tamil**, or **Tanglish** using only saved lead details, with system instructions forbidding invented fees, discounts, or dates.
- Falls back automatically to grounded templates in `server/templates.ts` if Gemini is unavailable or `GEMINI_API_KEY` is unset.
- Enforces a **human review checkbox** in the UI before copying or logging any draft.

## Security & Data Isolation

- Only signed-in users with a verified email (`Firebase Authentication`) can access the app and `/api/*` endpoints (verified server-side with `firebase-admin` `verifyIdToken`).
- `firestore.rules` restricts every `/users/{userId}`, `/leads/{leadId}`, and `/leads/{leadId}/activities/{activityId}` document strictly to its `ownerId`.

## Environment & Running Locally

Copy `.env.example` to `.env` and configure:
- `GEMINI_API_KEY`: Server-side Gemini API key (configured via Secrets in AI Studio).
- `APP_URL`: Hosted application URL.

```bash
npm install
npm run dev
```

For production:
```bash
npm run build
npm start
```
