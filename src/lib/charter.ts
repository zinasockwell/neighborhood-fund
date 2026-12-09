// The group's charter: what we decided at our meeting. Stored as versions (see
// charters.ts) and later turned into a scoring rubric.

export type Decision = { title: string; question: string; decision: string };

export type CharterContent = {
  mission: string;
  thesis: string;
  groundRules: string;
  riskTolerance: string;
  decisions: Decision[];
};

export const CHARTER_SECTIONS = [
  {
    id: "mission",
    label: "Mission",
    help: "Why does our group exist? What do we want our investing to do for the neighborhood and for us?",
    required: true,
  },
  {
    id: "thesis",
    label: "Investment thesis",
    help: "What kinds of businesses do we back, and why do we think they're good bets?",
    required: true,
  },
  {
    id: "groundRules",
    label: "Ground rules",
    help: "Firm rules, such as what counts as local, what we won't invest in, and how we decide together.",
    required: true,
  },
  {
    id: "riskTolerance",
    label: "Risk tolerance",
    help: "How much loss can we accept, how long can money be tied up, and what return makes it worthwhile?",
    required: false,
  },
] as const;

export type SectionId = (typeof CHARTER_SECTIONS)[number]["id"];

const MAX_LENGTH = 4000;

export function emptyCharter(): CharterContent {
  return { mission: "", thesis: "", groundRules: "", riskTolerance: "", decisions: [] };
}

// Read the submitted form. Returns errors keyed by field for anything required
// that is blank, or too long.
export function parseCharter(form: FormData): { content: CharterContent; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const content = emptyCharter();

  for (const s of CHARTER_SECTIONS) {
    const value = String(form.get(s.id) ?? "").trim();
    if (s.required && !value) errors[s.id] = `Please fill in the ${s.label.toLowerCase()}.`;
    if (value.length > MAX_LENGTH) errors[s.id] = `Please keep this under ${MAX_LENGTH} characters.`;
    content[s.id] = value;
  }

  const count = Number(form.get("decisionCount") ?? 0);
  for (let i = 0; i < Math.min(Number.isInteger(count) ? count : 0, 20); i++) {
    const title = String(form.get(`decision_title_${i}`) ?? "").trim();
    const question = String(form.get(`decision_question_${i}`) ?? "").trim();
    const decision = String(form.get(`decision_${i}`) ?? "").trim();
    if (decision.length > MAX_LENGTH) errors[`decision_${i}`] = `Please keep this under ${MAX_LENGTH} characters.`;
    if (title && decision) content.decisions.push({ title, question, decision });
  }
  return { content, errors };
}

// The whole charter as labeled plain text. This is what the AI reads, and what
// we check its quotes against.
export function charterText(c: CharterContent): string {
  const parts = CHARTER_SECTIONS.filter((s) => c[s.id]).map((s) => `${s.label.toUpperCase()}\n${c[s.id]}`);
  if (c.decisions.length) {
    parts.push(
      "DECISIONS FROM OUR MEETING\n" +
        c.decisions.map((d) => `Question: ${d.title}${d.question ? ` — ${d.question}` : ""}\nDecision: ${d.decision}`).join("\n\n"),
    );
  }
  return parts.join("\n\n");
}
