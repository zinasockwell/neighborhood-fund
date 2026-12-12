import { MEMBERS } from "@/config/members";
import { OUTCOMES, STANCES, visibleViews, type ViewEntry } from "@/lib/decision";
import { getDecisionRecord } from "@/lib/decisions";
import { getCurrentMember } from "@/lib/member";
import { GroupNoteForm, MyViewForm } from "./decision-forms";

const nameOf = (id: string) => MEMBERS.find((m) => m.id === id)?.name ?? id;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export async function DecisionSection({ dealId }: { dealId: number }) {
  const member = await getCurrentMember();
  if (!member) return null;
  const { views, notes } = await getDecisionRecord(dealId);
  const { mine, others, recorded, hiddenCount } = visibleViews(views, member.id);
  const latest = notes[0];
  const waiting = MEMBERS.filter((m) => !recorded.includes(m.id));

  return (
    <section>
      <h2 className="mt-10 text-lg font-semibold">Our decision</h2>
      <MyViewForm key={mine?.createdAt ?? "new"} dealId={dealId} mine={mine} />

      <h3 className="mt-6 font-semibold">Everyone&apos;s views</h3>
      {!mine ? (
        <p className="mt-2 text-stone-600">
          {hiddenCount > 0
            ? `${hiddenCount} of us ${hiddenCount === 1 ? "has" : "have"} recorded a view. `
            : "No one has recorded a view yet. "}
          Others&apos; views appear after you record yours.
        </p>
      ) : (
        <ul className="mt-2 space-y-3">
          {[mine, ...others].map((v) => (
            <li key={v.memberId} className="rounded-lg border border-stone-200 bg-white p-4">
              <p className="font-medium">
                {nameOf(v.memberId)}: {label(v)}
                {v.amount !== null && <span className="ml-2 font-normal text-stone-600">about {money(v.amount)}</span>}
              </p>
              <p className="mt-1">{v.reason}</p>
              <p className="mt-1 text-xs text-stone-500">
                {when(v.createdAt)}
                {changes(views, v) > 0 && ` · changed ${changes(views, v)} time${changes(views, v) === 1 ? "" : "s"}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      {mine && waiting.length > 0 && (
        <p className="mt-2 text-sm text-stone-500">Still to record: {waiting.map((m) => m.name).join(", ")}.</p>
      )}

      <h3 className="mt-8 font-semibold">The group&apos;s decision</h3>
      {latest && (
        <div className="mt-2 rounded-lg border border-stone-200 bg-white p-5">
          <p className="font-medium">{OUTCOMES.find((o) => o.id === latest.outcome)?.label}</p>
          <p className="mt-2 whitespace-pre-wrap">{latest.summary}</p>
          {latest.dissent && (
            <p className="mt-2 whitespace-pre-wrap">
              <span className="text-sm font-medium text-stone-500">Disagreement: </span>
              {latest.dissent}
            </p>
          )}
          <p className="mt-2 text-xs text-stone-500">
            {nameOf(latest.createdBy)}, {when(latest.createdAt)}
            {notes.length > 1 && ` · ${notes.length - 1} earlier version${notes.length === 2 ? "" : "s"} kept`}
          </p>
        </div>
      )}
      <GroupNoteForm key={latest?.id ?? "new"} dealId={dealId} latest={latest} />
    </section>
  );
}

const label = (v: ViewEntry) => STANCES.find((s) => s.id === v.stance)?.label ?? v.stance;
const changes = (all: ViewEntry[], v: ViewEntry) => all.filter((e) => e.memberId === v.memberId).length - 1;
