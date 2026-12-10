"use client";

import { useActionState } from "react";
import { runScoring, type ScoreState } from "../actions";

export function ScoreButton({ dealId, again }: { dealId: number; again: boolean }) {
  const [state, action, pending] = useActionState<ScoreState, FormData>(runScoring, {});
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-4">
      <input type="hidden" name="dealId" value={dealId} />
      <button
        disabled={pending}
        className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Scoring… (up to a minute)" : again ? "Score again" : "Score this deal"}
      </button>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
