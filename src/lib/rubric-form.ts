import { LOOK_IN, normalizeWeights, type Rubric } from "@/lib/rubric";

// Reads the rubric editor form. Rows marked "remove", or with no name, are
// skipped. Weights are rescaled to add up to 100. Errors are keyed by field.

const MAX_ROWS = 30;
const MAX_TEXT = 600;
const ADDED_BASIS = "Added by the group";

export function parseRubricForm(form: FormData): { rubric: Rubric; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const count = (k: string) => {
    const n = Number(form.get(k) ?? 0);
    return Number.isInteger(n) && n > 0 ? Math.min(n, MAX_ROWS) : 0;
  };
  const text = (k: string) => {
    const v = get(k);
    if (v.length > MAX_TEXT) errors[k] = `Please keep this under ${MAX_TEXT} characters.`;
    return v;
  };
  const removed = (k: string) => form.get(k) === "on";

  const hardScreens: Rubric["hardScreens"] = [];
  for (let i = 0; i < count("s_count"); i++) {
    const name = text(`s_name_${i}`);
    if (!name || removed(`s_remove_${i}`)) continue;
    const rule = text(`s_rule_${i}`);
    if (!rule) errors[`s_rule_${i}`] = "Describe the rule.";
    hardScreens.push({ name, rule, basis: get(`s_basis_${i}`) || ADDED_BASIS });
  }

  const criteria: Rubric["criteria"] = [];
  for (let i = 0; i < count("c_count"); i++) {
    const name = text(`c_name_${i}`);
    if (!name || removed(`c_remove_${i}`)) continue;
    const weightText = get(`c_weight_${i}`);
    const weight = Number(weightText);
    if (weightText === "" || !Number.isFinite(weight) || weight < 0) {
      errors[`c_weight_${i}`] = "Enter a weight of 0 or more.";
    }
    const lookIn = get(`c_look_${i}`) as (typeof LOOK_IN)[number];
    if (!LOOK_IN.includes(lookIn)) errors[`c_look_${i}`] = "Pick where in the Form C to look.";
    criteria.push({
      name,
      description: text(`c_desc_${i}`),
      weight: Number.isFinite(weight) && weight >= 0 ? weight : 0,
      low: text(`c_low_${i}`),
      mid: text(`c_mid_${i}`),
      high: text(`c_high_${i}`),
      lookIn,
      basis: get(`c_basis_${i}`) || ADDED_BASIS,
    });
  }
  if (criteria.length === 0) errors.general = "A rubric needs at least one criterion.";

  const founderQuestions: Rubric["founderQuestions"] = [];
  for (let i = 0; i < count("q_count"); i++) {
    const question = text(`q_text_${i}`);
    if (!question || removed(`q_remove_${i}`)) continue;
    founderQuestions.push({ question, basis: get(`q_basis_${i}`) || ADDED_BASIS });
  }

  const weights = normalizeWeights(criteria.map((c) => c.weight));
  return {
    rubric: { hardScreens, criteria: criteria.map((c, i) => ({ ...c, weight: weights[i] })), founderQuestions },
    errors,
  };
}
