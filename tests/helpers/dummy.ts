import { QUESTIONS, type Question } from "@/config/questions";
import { rankField } from "@/lib/answers";

// Builds a valid, complete questionnaire submission from the real question
// list, so these tests keep working when questions are added or reworded.
// `variant` picks different options so dummy members don't all look identical.
export function dummyForm(variant = 0, overrides: Record<string, string | string[]> = {}): FormData {
  const form = new FormData();
  for (const q of QUESTIONS) fill(form, q, variant);
  for (const [key, value] of Object.entries(overrides)) {
    form.delete(key);
    for (const v of Array.isArray(value) ? value : [value]) form.append(key, v);
  }
  return form;
}

function fill(form: FormData, q: Question, variant: number) {
  switch (q.type) {
    case "rank": {
      // Rotate the items so each variant ranks them in a different order.
      const n = q.items.length;
      q.items.forEach((_, i) => form.set(rankField(q, i + 1), q.items[(i + variant) % n]));
      break;
    }
    case "single":
      form.set(q.id, q.options[variant % q.options.length]);
      break;
    case "multi":
      form.append(q.id, q.options[variant % q.options.length]);
      form.append(q.id, q.options[(variant + 1) % q.options.length]);
      if (q.otherText) form.set(`${q.id}__other`, `dummy other ${variant}`);
      break;
    case "text":
      form.set(q.id, `Dummy free-text answer ${variant}`);
      break;
  }
}

// Copy of a form, for tampering with one field without touching the original.
export function copyForm(form: FormData): FormData {
  const copy = new FormData();
  for (const [k, v] of form) copy.append(k, v);
  return copy;
}
