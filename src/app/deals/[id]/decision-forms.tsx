"use client";

import { useActionState } from "react";
import { OUTCOMES, STANCES, type ViewEntry } from "@/lib/decision";
import type { GroupNote } from "@/lib/decisions";
import { saveGroupNote, saveMyView, type DecisionState } from "./decision-actions";

const box =
  "mt-2 w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700";
const button = "rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60";

function Status({ state }: { state: DecisionState }) {
  return (
    <>
      {state.saved && <p className="text-sm text-emerald-800">Saved.</p>}
      {state.failed && <p className="text-sm text-red-700">{state.failed}</p>}
    </>
  );
}
const fieldError = (state: DecisionState, key: string) =>
  state.errors?.[key] && <span className="mt-1 block text-sm text-red-700">{state.errors[key]}</span>;

export function MyViewForm({ dealId, mine }: { dealId: number; mine?: ViewEntry }) {
  const [state, action, pending] = useActionState<DecisionState, FormData>(saveMyView, {});
  return (
    <form action={action} className="mt-3 space-y-4 rounded-lg border border-stone-200 bg-white p-5">
      <input type="hidden" name="dealId" value={dealId} />
      <fieldset>
        <legend className="font-medium">Your view</legend>
        <div className="mt-2 space-y-1">
          {STANCES.map((s) => (
            <label key={s.id} className="flex items-center gap-2">
              <input type="radio" name="stance" value={s.id} defaultChecked={mine?.stance === s.id} />
              {s.label}
            </label>
          ))}
        </div>
        {fieldError(state, "stance")}
      </fieldset>
      <label className="block">
        <span className="font-medium">Why</span>
        <textarea name="reason" rows={3} defaultValue={mine?.reason} className={box} />
        {fieldError(state, "reason")}
      </label>
      <label className="block text-sm">
        <span className="font-medium">
          Amount you might invest <span className="font-normal text-stone-500">optional, shown to the group once they have recorded their own views, only if investing</span>
        </span>
        <input name="amount" inputMode="decimal" defaultValue={mine?.amount ?? ""} className={`${box} max-w-40`} />
        {fieldError(state, "amount")}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={pending} className={button}>
          {pending ? "Saving…" : mine ? "Update my view" : "Record my view"}
        </button>
        <Status state={state} />
      </div>
      <p className="text-xs text-stone-500">
        Updating adds a new entry. Nothing is overwritten. Each of us invests individually through the portal.
      </p>
    </form>
  );
}

export function GroupNoteForm({ dealId, latest }: { dealId: number; latest?: GroupNote }) {
  const [state, action, pending] = useActionState<DecisionState, FormData>(saveGroupNote, {});
  return (
    <form action={action} className="mt-3 space-y-4 rounded-lg border border-stone-200 bg-white p-5">
      <input type="hidden" name="dealId" value={dealId} />
      <fieldset>
        <legend className="font-medium">Where the group landed</legend>
        <div className="mt-2 space-y-1">
          {OUTCOMES.map((o) => (
            <label key={o.id} className="flex items-center gap-2">
              <input type="radio" name="outcome" value={o.id} defaultChecked={latest?.outcome === o.id} />
              {o.label}
            </label>
          ))}
        </div>
        {fieldError(state, "outcome")}
      </fieldset>
      <label className="block">
        <span className="font-medium">What we decided and why</span>
        <textarea name="summary" rows={3} defaultValue={latest?.summary} className={box} />
        {fieldError(state, "summary")}
      </label>
      <label className="block">
        <span className="font-medium">
          Who disagreed, and about what <span className="text-sm font-normal text-stone-500">optional</span>
        </span>
        <textarea name="dissent" rows={2} defaultValue={latest?.dissent} className={box} />
        {fieldError(state, "dissent")}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={pending} className={button}>
          {pending ? "Saving…" : latest ? "Save a new version" : "Record the group's decision"}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}
