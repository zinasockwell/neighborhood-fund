"use client";

import { useActionState } from "react";
import { draftRubric, type RubricActionState } from "./actions";

export function DraftPanel({ baseId }: { baseId?: number }) {
  const [state, action, pending] = useActionState<RubricActionState, FormData>(draftRubric, {});
  return (
    <form action={action} className="rounded-lg border border-stone-200 bg-white p-5">
      {baseId && <input type="hidden" name="baseId" value={baseId} />}
      <p className="font-medium">{baseId ? "Revise with the AI" : "Draft a rubric from the latest charter"}</p>
      {baseId && (
        <label className="mt-3 block text-sm text-stone-600">
          What should change? (optional) For example: &quot;weigh learning more&quot; or &quot;add a screen for…&quot;
          <textarea
            name="feedback"
            rows={2}
            className="mt-2 w-full rounded-md border border-stone-300 px-3 py-2 text-base text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
          />
        </label>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
        >
          {pending ? "Drafting… (about 15 seconds)" : baseId ? "Regenerate" : "Draft rubric"}
        </button>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      </div>
      <p className="mt-3 text-xs text-stone-500">
        The AI only drafts. Anything that doesn&apos;t quote the charter is removed automatically, and weights are
        rescaled to add up to 100. This saves a new version; nothing is overwritten.
      </p>
    </form>
  );
}
