// The rules of the questionnaire chat, done by code: what counts as a valid
// answer, which question comes next, and how notes become a markdown page.
// The AI never decides any of this; it only helps read what someone typed.
import { QUESTIONS, type Question } from "@/config/questions";
import type { AnswerValue, Answers } from "@/lib/answers";

export type Checked = { ok: true; value: AnswerValue } | { ok: false; error: string };

const MAX_TEXT = 3000;
const MAX_OTHER = 300;

export function checkAnswer(q: Question, value: unknown): Checked {
  const bad = (error: string): Checked => ({ ok: false, error });
  switch (q.type) {
    case "rank": {
      if (!Array.isArray(value) || value.length !== q.items.length) return bad("Rank every item.");
      if (!value.every((v) => typeof v === "string" && q.items.includes(v)) || new Set(value).size !== value.length) {
        return bad("Each item can only be ranked once.");
      }
      return { ok: true, value: value as string[] };
    }
    case "single":
      return typeof value === "string" && q.options.includes(value) ? { ok: true, value } : bad("Choose one of the options.");
    case "multi": {
      const v = value as { selected?: unknown; other?: unknown } | null;
      const selected = v?.selected;
      if (!Array.isArray(selected) || !selected.every((s) => typeof s === "string" && q.options.includes(s)) || new Set(selected).size !== selected.length) {
        return bad("Choose from the options.");
      }
      const other = q.otherText && typeof v?.other === "string" ? v.other.trim().slice(0, MAX_OTHER) : "";
      return { ok: true, value: other ? { selected, other } : { selected } };
    }
    case "text":
      return typeof value === "string" && value.length <= MAX_TEXT
        ? { ok: true, value: value.trim() }
        : bad(`Keep this under ${MAX_TEXT} characters.`);
  }
}

export function describeAnswer(q: Question, value: AnswerValue | undefined): string {
  if (value === undefined) return "Not answered yet";
  switch (q.type) {
    case "rank":
      return (value as string[]).map((v, i) => `${i + 1}. ${v}`).join("  ");
    case "single":
      return value as string;
    case "multi": {
      const m = value as { selected: string[]; other?: string };
      const all = [...m.selected, ...(m.other ? [`${m.other} (written in)`] : [])];
      return all.length ? all.join(", ") : "None of these";
    }
    case "text":
      return (value as string) || "Skipped";
  }
}

export const firstUnanswered = (answers: Answers) => QUESTIONS.find((q) => !(q.id in answers));

// Every question has an answer on file (free text may be skipped, but is on file).
export const isComplete = (answers: Answers) =>
  QUESTIONS.every((q) => q.id in answers && checkAnswer(q, answers[q.id]).ok);

export const answeredCount = (answers: Answers) => QUESTIONS.filter((q) => q.id in answers).length;

export type NoteKind = "comment" | "question";
export type Note = { id: number; questionId: string | null; kind: NoteKind; text: string; createdAt: string };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // 2026-12-13

const bullet = (n: Note) => `- ${day(n.createdAt)}: ${n.text.trim().replace(/\n+/g, "\n  ")}`;

// A member's notes as one markdown document, in questionnaire order.
export function notesMarkdown(notes: Note[]): string {
  const out = ["# My questionnaire notes", "", "_Only you can see this page._", ""];
  if (!notes.length) return out.concat("Nothing here yet. Add a comment in the chat and it will appear here.").join("\n");

  const chrono = [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
  QUESTIONS.forEach((q, i) => {
    const mine = chrono.filter((n) => n.questionId === q.id && n.kind === "comment");
    if (mine.length) out.push(`## ${i + 1}. ${q.prompt}`, "", ...mine.map(bullet), "");
  });
  const asked = chrono.filter((n) => n.kind === "question");
  if (asked.length) out.push("## Questions to look into", "", ...asked.map(bullet), "");
  const loose = chrono.filter((n) => n.kind === "comment" && !QUESTIONS.some((q) => q.id === n.questionId));
  if (loose.length) out.push("## Other comments", "", ...loose.map(bullet), "");
  return out.join("\n").trimEnd() + "\n";
}

// Every saved pass as one markdown document, newest first.
export function answersMarkdown(versions: { createdAt: string; answers: Answers }[]): string {
  const out = ["# My earlier answers", "", "_Only you can see this page. Each time you save, that pass is kept here._", ""];
  const total = versions.length;
  [...versions].reverse().forEach((v, i) => {
    out.push(`## Pass ${total - i}, saved ${day(v.createdAt)}${i === 0 ? " (current)" : ""}`, "");
    QUESTIONS.forEach((q, n) => {
      const a = v.answers[q.id];
      // A ranking as "1. A  2. B" would be read as a nested numbered list.
      const shown = q.type === "rank" && Array.isArray(a) ? a.join(" → ") : describeAnswer(q, a);
      out.push(`${n + 1}. **${q.prompt}**  `, `   ${shown.replace(/\n+/g, " ")}`);
    });
    out.push("");
  });
  if (!total) out.push("Nothing saved yet.");
  return out.join("\n").trimEnd() + "\n";
}
