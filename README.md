# Neighborhood Fund

A workspace for a group of friends who research local small-business investments
together (Regulation Crowdfunding deals) and each invest individually through a
registered funding portal. Built for the "Build It for Yourself" track of our
Generative AI course.

## Workflow

| Step | When | What the AI does |
|---|---|---|
| 1. Questionnaire | One-time setup | Finds where members agree and differ; drafts an agenda for an in-person meeting |
| 2. Charter & rubric | One-time setup | Turns group decisions into a scoring rubric and a list of deal structures |
| 3. Deal analysis | Each deal | Reads a Form C, scores it with page citations, suggests structures and founder questions |
| 4. Decision log | Each deal | Records the group's discussion and dissent |

## Running locally

```bash
npm install
npm run dev
```

Create `.env.local` (never committed) with:

```
APP_PASSCODE=...      # shared passcode for the group
OPENAI_API_KEY=...    # the course's CBS AI key
OPENAI_BASE_URL=https://cbsai.business.columbia.edu/api/v1
```

`DATABASE_URL` (Neon) comes from `npx vercel env pull .env.development.local`.
The course endpoint only allows the model `gpt-4o-mini` (anything else returns
"Model not allowed"); override with `OPENAI_MODEL` if that changes.

## How the group summary works

`/questionnaire/summary` appears once every member has answered.

1. **Plain code compares the answers** (`src/lib/analysis.ts`) and describes each
   question in words only (unanimous, mostly aligned, split, how far apart). No
   counts, no names; money questions never name an amount.
2. **The AI drafts a meeting agenda** (`src/lib/summary-ai.ts`) from that
   comparison plus the free-text answers in random order, with names removed.
3. **Its answer is checked in code** before anyone sees it: quotes must appear
   word-for-word in a member's answer, and anything naming a member or counting
   people is dropped.
4. The result is saved; the page warns if someone changes an answer afterward.

## Tests

```bash
npm test
```

Runs the questionnaire tests with generated dummy answers: validation rules,
saving and privacy in the database, and the form's save action. The database
tests use clearly fake member ids (`__test_db_...`, `__test_action_...`) that are deleted afterward,
and are skipped if `DATABASE_URL` isn't available (pull it with
`npx vercel env pull .env.development.local`).
