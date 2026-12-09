"use client";

import { useActionState } from "react";
import { LOOK_IN, type Rubric } from "@/lib/rubric";
import { saveRubricEdit, type RubricActionState } from "./actions";

const input =
  "mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700";
const label = "block text-xs font-medium uppercase tracking-wide text-stone-500";

export function RubricEditor({ rubric, baseId }: { rubric: Rubric; baseId: number }) {
  const [state, action, pending] = useActionState<RubricActionState, FormData>(saveRubricEdit, {});
  const err = (k: string) => state.errors?.[k] && <span className="mt-1 block text-xs text-red-700">{state.errors[k]}</span>;

  // One blank row at the end of each list, for adding.
  const screens = [...rubric.hardScreens, { name: "", rule: "", basis: "" }];
  const criteria = [...rubric.criteria, { name: "", description: "", weight: 0, low: "", mid: "", high: "", lookIn: LOOK_IN[0], basis: "" }];
  const questions = [...rubric.founderQuestions, { question: "", basis: "" }];

  const basisNote = (basis: string) =>
    basis ? <p className="mt-2 text-xs text-stone-500">From the charter: <span className="italic">“{basis}”</span></p> : null;

  return (
    <form action={action} className="space-y-10">
      <input type="hidden" name="baseId" value={baseId} />
      <input type="hidden" name="s_count" value={screens.length} />
      <input type="hidden" name="c_count" value={criteria.length} />
      <input type="hidden" name="q_count" value={questions.length} />

      <section>
        <h3 className="text-lg font-semibold">Hard screens</h3>
        <p className="text-sm text-stone-500">Pass/fail. A deal that fails any one is out. Leave the last row blank unless adding.</p>
        <div className="mt-3 space-y-3">
          {screens.map((s, i) => (
            <div key={i} className="rounded-lg border border-stone-200 bg-white p-4">
              <input type="hidden" name={`s_basis_${i}`} value={s.basis} />
              <label className={label}>Name<input name={`s_name_${i}`} defaultValue={s.name} className={input} /></label>
              <label className={`${label} mt-2`}>Rule<input name={`s_rule_${i}`} defaultValue={s.rule} className={input} /></label>
              {err(`s_rule_${i}`)}
              {basisNote(s.basis)}
              {s.name && <label className="mt-2 flex items-center gap-2 text-sm text-stone-600"><input type="checkbox" name={`s_remove_${i}`} /> Remove</label>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-lg font-semibold">Scoring criteria</h3>
        <p className="text-sm text-stone-500">Weights are relative; on save they&apos;re rescaled to add up to 100.</p>
        <div className="mt-3 space-y-3">
          {criteria.map((c, i) => (
            <div key={i} className="rounded-lg border border-stone-200 bg-white p-4">
              <input type="hidden" name={`c_basis_${i}`} value={c.basis} />
              <div className="grid gap-3 sm:grid-cols-[1fr_6rem_12rem]">
                <label className={label}>Name<input name={`c_name_${i}`} defaultValue={c.name} className={input} /></label>
                <label className={label}>Weight<input name={`c_weight_${i}`} type="number" min={0} step="any" defaultValue={c.name ? c.weight : ""} className={input} />{err(`c_weight_${i}`)}</label>
                <label className={label}>Look in
                  <select name={`c_look_${i}`} defaultValue={c.lookIn} className={input}>
                    {LOOK_IN.map((l) => <option key={l}>{l}</option>)}
                  </select>
                  {err(`c_look_${i}`)}
                </label>
              </div>
              <label className={`${label} mt-2`}>What it measures<input name={`c_desc_${i}`} defaultValue={c.description} className={input} /></label>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                <label className={label}>Low score<textarea name={`c_low_${i}`} rows={2} defaultValue={c.low} className={input} /></label>
                <label className={label}>Middle score<textarea name={`c_mid_${i}`} rows={2} defaultValue={c.mid} className={input} /></label>
                <label className={label}>High score<textarea name={`c_high_${i}`} rows={2} defaultValue={c.high} className={input} /></label>
              </div>
              {basisNote(c.basis)}
              {c.name && <label className="mt-2 flex items-center gap-2 text-sm text-stone-600"><input type="checkbox" name={`c_remove_${i}`} /> Remove</label>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-lg font-semibold">Questions for the founder</h3>
        <p className="text-sm text-stone-500">What a Form C can&apos;t show us.</p>
        <div className="mt-3 space-y-3">
          {questions.map((q, i) => (
            <div key={i} className="rounded-lg border border-stone-200 bg-white p-4">
              <input type="hidden" name={`q_basis_${i}`} value={q.basis} />
              <label className={label}>Question<input name={`q_text_${i}`} defaultValue={q.question} className={input} /></label>
              {basisNote(q.basis)}
              {q.question && <label className="mt-2 flex items-center gap-2 text-sm text-stone-600"><input type="checkbox" name={`q_remove_${i}`} /> Remove</label>}
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-60">
          {pending ? "Saving…" : "Save my edits as a new version"}
        </button>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state.errors && <p className="text-sm text-red-700">{state.errors.general ?? "Some fields need attention above."}</p>}
      </div>
    </form>
  );
}
