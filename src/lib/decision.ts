// The decision log's rules, done by code: checking what a member submits, and
// who may see whose view. Nothing here touches the database.

export const STANCES = [
  { id: "invest", label: "Leaning toward investing" },
  { id: "pass", label: "Passing" },
  { id: "unsure", label: "Not sure yet" },
] as const;
export type Stance = (typeof STANCES)[number]["id"];

export const OUTCOMES = [
  { id: "interested", label: "The group is interested" },
  { id: "pass", label: "The group passes" },
  { id: "revisit", label: "Revisit later" },
] as const;
export type Outcome = (typeof OUTCOMES)[number]["id"];

export type ViewEntry = {
  memberId: string;
  stance: Stance;
  reason: string;
  amount: number | null; // optional, whole dollars
  createdAt: string;
};

const MAX_TEXT = 3000;
const MAX_AMOUNT = 1_000_000;

export type ViewInput = { stance: Stance; reason: string; amount: number | null };

export function parseView(form: FormData): { value?: ViewInput; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const stance = STANCES.find((s) => s.id === form.get("stance"))?.id;
  if (!stance) errors.stance = "Choose one.";

  const reason = String(form.get("reason") ?? "").trim();
  if (!reason) errors.reason = "Give a reason, even a short one.";
  else if (reason.length > MAX_TEXT) errors.reason = `Keep this under ${MAX_TEXT} characters.`;

  let amount: number | null = null;
  const raw = String(form.get("amount") ?? "").replace(/[$,\s]/g, "");
  if (raw && stance === "invest") {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT) errors.amount = `Enter a dollar amount up to ${MAX_AMOUNT.toLocaleString("en-US")}.`;
    else amount = Math.round(n);
  }
  return Object.keys(errors).length ? { errors } : { value: { stance: stance!, reason, amount }, errors };
}

export type OutcomeInput = { outcome: Outcome; summary: string; dissent: string };

export function parseOutcome(form: FormData): { value?: OutcomeInput; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const outcome = OUTCOMES.find((o) => o.id === form.get("outcome"))?.id;
  if (!outcome) errors.outcome = "Choose one.";
  const summary = String(form.get("summary") ?? "").trim();
  if (!summary) errors.summary = "Say where the group landed and why.";
  const dissent = String(form.get("dissent") ?? "").trim();
  if (summary.length > MAX_TEXT) errors.summary = `Keep this under ${MAX_TEXT} characters.`;
  if (dissent.length > MAX_TEXT) errors.dissent = `Keep this under ${MAX_TEXT} characters.`;
  return Object.keys(errors).length ? { errors } : { value: { outcome: outcome!, summary, dissent }, errors };
}

// Each member's newest entry. `entries` may be in any order.
export function latestPerMember(entries: ViewEntry[]): ViewEntry[] {
  const newest = new Map<string, ViewEntry>();
  for (const e of entries) {
    const seen = newest.get(e.memberId);
    if (!seen || e.createdAt >= seen.createdAt) newest.set(e.memberId, e);
  }
  return [...newest.values()];
}

// Others' views stay hidden until the viewer has recorded their own, so nobody
// is swayed by who went first. Who has recorded is shown either way.
export function visibleViews(entries: ViewEntry[], viewerId: string) {
  const latest = latestPerMember(entries);
  const mine = latest.find((e) => e.memberId === viewerId);
  return {
    recorded: latest.map((e) => e.memberId),
    mine,
    others: mine ? latest.filter((e) => e.memberId !== viewerId) : [],
    hiddenCount: mine ? 0 : latest.length,
  };
}
