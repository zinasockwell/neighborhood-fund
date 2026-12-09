"use client";

import { useActionState } from "react";
import type { Question } from "@/config/questions";
import { rankField, type Answers, type MultiAnswer } from "@/lib/answers";
import { submitQuestionnaire, type SaveState } from "./actions";

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th"];

export function QuestionnaireForm({
  questions,
  initial,
}: {
  questions: Question[];
  initial?: Answers;
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(submitQuestionnaire, {});

  return (
    <form action={action} className="space-y-8">
      {questions.map((q, i) => (
        <fieldset key={q.id} className="rounded-lg border border-stone-200 bg-white p-5">
          <legend className="sr-only">{q.prompt}</legend>
          <p className="font-medium">
            <span className="mr-2 text-stone-400">{i + 1}.</span>
            {q.prompt}
          </p>
          {q.help && <p className="mt-1 text-sm text-stone-500">{q.help}</p>}
          <div className="mt-4">
            <QuestionInput q={q} initial={initial?.[q.id]} />
          </div>
          {state.errors?.[q.id] && <p className="mt-3 text-sm text-red-700">{state.errors[q.id]}</p>}
        </fieldset>
      ))}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
        >
          {pending ? "Saving…" : initial ? "Update my answers" : "Submit my answers"}
        </button>
        {state.saved && <p className="text-sm text-emerald-800">Saved. You can change your answers any time.</p>}
        {state.errors && <p className="text-sm text-red-700">Some answers need attention above.</p>}
        {state.failed && <p className="text-sm text-red-700">{state.failed}</p>}
      </div>
    </form>
  );
}

function QuestionInput({ q, initial }: { q: Question; initial: Answers[string] | undefined }) {
  switch (q.type) {
    case "rank": {
      const order = Array.isArray(initial) ? initial : [];
      return (
        <div className="space-y-2">
          {q.items.map((_, i) => (
            <label key={i} className="flex items-center gap-3">
              <span className="w-10 text-sm font-medium text-stone-600">{ORDINALS[i]}</span>
              <select
                name={rankField(q, i + 1)}
                defaultValue={order[i] ?? ""}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5"
              >
                <option value="" disabled>
                  Choose…
                </option>
                {q.items.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    }
    case "single":
      return (
        <div className="space-y-2">
          {q.options.map((opt) => (
            <label key={opt} className="flex items-center gap-3">
              <input type="radio" name={q.id} value={opt} defaultChecked={initial === opt} />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      );
    case "multi": {
      const prev = (initial as MultiAnswer | undefined) ?? { selected: [] };
      return (
        <div className="space-y-2">
          {q.options.map((opt) => (
            <label key={opt} className="flex items-center gap-3">
              <input type="checkbox" name={q.id} value={opt} defaultChecked={prev.selected.includes(opt)} />
              <span>{opt}</span>
            </label>
          ))}
          {q.otherText && (
            <input
              name={`${q.id}__other`}
              defaultValue={prev.other ?? ""}
              placeholder="Other (optional)"
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-1.5"
            />
          )}
        </div>
      );
    }
    case "text":
      return (
        <textarea
          name={q.id}
          defaultValue={typeof initial === "string" ? initial : ""}
          rows={4}
          placeholder="Optional"
          className="w-full rounded-md border border-stone-300 px-3 py-2"
        />
      );
  }
}
