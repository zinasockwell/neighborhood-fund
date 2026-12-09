"use client";

import { useActionState } from "react";
import { CHARTER_SECTIONS, type CharterContent } from "@/lib/charter";
import { submitCharter, type SaveCharterState } from "./actions";

const box = "mt-2 w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700";

export function CharterForm({
  initial,
  decisions,
}: {
  initial: CharterContent;
  decisions: { title: string; question: string; decision: string }[];
}) {
  const [state, action, pending] = useActionState<SaveCharterState, FormData>(submitCharter, {});
  return (
    <form action={action} className="space-y-8">
      {CHARTER_SECTIONS.map((s) => (
        <label key={s.id} className="block">
          <span className="font-medium">
            {s.label}
            {!s.required && <span className="ml-2 text-sm font-normal text-stone-400">optional</span>}
          </span>
          <span className="mt-1 block text-sm text-stone-500">{s.help}</span>
          <textarea name={s.id} rows={4} defaultValue={initial[s.id]} className={box} />
          {state.errors?.[s.id] && <span className="mt-1 block text-sm text-red-700">{state.errors[s.id]}</span>}
        </label>
      ))}

      {decisions.length > 0 && (
        <fieldset className="space-y-6 rounded-lg border border-stone-200 bg-white p-5">
          <legend className="px-2 font-medium">Decisions from our meeting</legend>
          <p className="-mt-2 text-sm text-stone-500">One box per agenda item. Leave blank any we didn&apos;t settle.</p>
          <input type="hidden" name="decisionCount" value={decisions.length} />
          {decisions.map((d, i) => (
            <label key={i} className="block">
              <input type="hidden" name={`decision_title_${i}`} value={d.title} />
              <input type="hidden" name={`decision_question_${i}`} value={d.question} />
              <span className="font-medium">{d.title}</span>
              {d.question && <span className="mt-1 block text-sm text-stone-600">{d.question}</span>}
              <textarea name={`decision_${i}`} rows={2} defaultValue={d.decision} className={box} />
              {state.errors?.[`decision_${i}`] && (
                <span className="mt-1 block text-sm text-red-700">{state.errors[`decision_${i}`]}</span>
              )}
            </label>
          ))}
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save as a new version"}
        </button>
        {state.saved && <p className="text-sm text-emerald-800">Saved as a new version.</p>}
        {state.errors && <p className="text-sm text-red-700">Some fields need attention above.</p>}
        {state.failed && <p className="text-sm text-red-700">{state.failed}</p>}
      </div>
    </form>
  );
}
