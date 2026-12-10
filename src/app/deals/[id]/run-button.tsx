"use client";

import { useActionState } from "react";
import type { ScoreState } from "../actions";

// A button that runs one of the AI steps for a deal.
export function RunButton(props: {
  action: (prev: ScoreState, form: FormData) => Promise<ScoreState>;
  dealId: number;
  label: string;
  pendingLabel: string;
}) {
  const [state, action, pending] = useActionState<ScoreState, FormData>(props.action, {});
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-4">
      <input type="hidden" name="dealId" value={props.dealId} />
      <button
        disabled={pending}
        className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? props.pendingLabel : props.label}
      </button>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
