"use client";

import { useActionState } from "react";
import { generateSummary, type GenerateState } from "./actions";

export function GenerateButton({ label, disabled }: { label: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState<GenerateState>(generateSummary, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <button
        type="submit"
        disabled={pending || disabled}
        className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
      >
        {pending ? "Generating… (about 10 seconds)" : label}
      </button>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
