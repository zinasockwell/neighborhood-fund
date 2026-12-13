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

1. **Plain code compares the answers** (`src/lib/analysis.ts`). The page shows,
   for every question, the answers that were chosen and how many members chose
   each (never who). The same comparison also produces a words-only sentence per
   question (no counts, no names; money questions never name an amount), and
   only those sentences go to the AI. The page recomputes the comparison from
   the current answers each time it loads.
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

## How the charter and rubric work

`/charter` has three tabs.

1. **Charter.** After the in-person meeting, the group records its mission,
   thesis, ground rules and risk tolerance, plus one decision box per item on
   the meeting agenda. Every save is a new version (who and when); nothing is
   overwritten.
2. **Scoring rubric.** The AI drafts hard screens, weighted criteria (with what
   a low, middle and high score looks like) and founder questions from the
   latest charter (`src/lib/rubric-ai.ts`). Checks in code (`src/lib/rubric.ts`):
   every item must quote a passage of the charter word for word, or it is
   dropped, and weights are rescaled to add up to 100. The group can edit by
   hand or ask the AI to revise with feedback; each save is a new version, and
   one version is marked **active** (the one used to score deals).
3. **Deal structures.** A hand-written reference list in
   `src/config/structures.ts` (revenue share, term loan, SAFE, convertible
   note, preferred and common equity, hybrids). Not AI-generated and not legal
   advice: check it against real offering documents.


## Deals (step 3)

Download `primary_doc.xml` (the cover form) and the PDFs from a Form C filing
page on EDGAR, then add them on the Deals page. SEC blocks automated downloads
that don't send a contact email, so we upload by hand instead.

- Offering terms and financials are read from the XML by code, without AI.
- PDF text is read in the browser (pdf.js). Pages that are pictures are read
  with Tesseract text recognition, about 4 seconds a page. The PDF itself is not
  uploaded; only its words are saved.
- Tesseract downloads its engine and English data from the jsDelivr CDN.
- Recognized text can contain mistakes (a dropped decimal point, for example),
  so check important numbers against the PDF.

### Scoring

"Score this deal" uses the active rubric (else the newest draft, else a clearly
labelled placeholder). Each must-have and criterion is a separate AI call that
reads the cover form and the pages a keyword ranking picks, up to about 36,000
characters. Code checks that every quote is on the page cited, withholds the
score if none is, and computes the weighted total. Every run is saved.

Known limits: the check does not judge the AI's reasoning, a quote can repeat a
text-recognition mistake (on our test filing "7.9%" was once read as "79%"), and
a page the keyword ranking skips is never seen.

### Other structures and founder questions

Standard questions come from code (our structures list, the rubric, and any
criterion that couldn't be scored). One AI call suggests other structures and
filing-specific questions. Code removes any that don't quote the documents, use
a figure not found in them, or repeat the offer. It doesn't judge whether an
idea is sensible or legal.

## Decision log (step 4)

On each deal's page, every member records their own view (leaning toward
investing, passing or not sure) with a reason and an optional amount, and anyone
can record where the group landed, including who disagreed. Others' views stay
hidden until you have recorded yours. Views are filed under the signed-in
member. Changing a view or the group's note adds a new row; nothing is
overwritten. `/decisions` summarizes every deal.

## Questionnaire chat

`/questionnaire` is a chat. Code decides the order, what counts as a valid
answer, and what is saved; the AI only reads typed messages (which option was
meant, whether it was a question, which listed sources fit). The bot never
writes explanations: when asked something it points to `src/config/sources.ts`
(hand-checked links), offers a web search link, and can save the question to
the member's notes. Typed comments are saved word for word in the member's
private notes (`/questionnaire/notes`, markdown, downloadable). Answers go to a
draft and only replace the finished questionnaire when the member saves, so the
group summary never sees half-finished answers. The old form is at
`/questionnaire/form`.

Every time a member saves the questionnaire, that pass is added to
`questionnaire_versions` (nothing is overwritten; a save with no changes adds
nothing). "Start over" begins a new pass with an empty draft; the saved answers,
and what the group summary uses, stay until the new pass is saved. Earlier
passes are at `/questionnaire/history` as downloadable markdown.
