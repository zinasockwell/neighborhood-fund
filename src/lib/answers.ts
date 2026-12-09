import { QUESTIONS, type Question } from "@/config/questions";

// One member's answers, keyed by question id.
//   rank   -> items in order, most important first
//   single -> the chosen option
//   multi  -> chosen options, plus optional free text
//   text   -> free text
export type MultiAnswer = { selected: string[]; other?: string };
export type AnswerValue = string | string[] | MultiAnswer;
export type Answers = Record<string, AnswerValue>;

export function rankField(q: Question, position: number) {
  return `${q.id}__rank_${position}`;
}

// Read the submitted form into Answers. Returns errors keyed by question id
// for anything missing or invalid (free-text questions are optional).
export function parseAnswers(form: FormData): { answers: Answers; errors: Record<string, string> } {
  const answers: Answers = {};
  const errors: Record<string, string> = {};

  for (const q of QUESTIONS) {
    switch (q.type) {
      case "rank": {
        const order = q.items.map((_, i) => String(form.get(rankField(q, i + 1)) ?? ""));
        if (order.some((v) => !q.items.includes(v))) {
          errors[q.id] = "Please rank every goal.";
        } else if (new Set(order).size !== order.length) {
          errors[q.id] = "Each goal can only have one rank.";
        }
        answers[q.id] = order;
        break;
      }
      case "single": {
        const v = String(form.get(q.id) ?? "");
        if (!q.options.includes(v)) errors[q.id] = "Please choose an answer.";
        answers[q.id] = v;
        break;
      }
      case "multi": {
        const selected = form.getAll(q.id).map(String).filter((v) => q.options.includes(v));
        const other = String(form.get(`${q.id}__other`) ?? "").trim();
        answers[q.id] = other ? { selected, other } : { selected };
        break;
      }
      case "text": {
        answers[q.id] = String(form.get(q.id) ?? "").trim();
        break;
      }
    }
  }
  return { answers, errors };
}
