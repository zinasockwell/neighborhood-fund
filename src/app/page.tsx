import Link from "next/link";
import { SECTIONS } from "@/components/nav";

const BLURBS: Record<string, string> = {
  "/questionnaire":
    "Everyone answers privately. The AI finds where we agree and differ, and drafts the agenda for our in-person meeting.",
  "/charter":
    "Record what we decided. The AI turns it into a scoring rubric and a menu of deal structures we can revisit.",
  "/deals":
    "Upload a Form C. Get the key facts, scores with page citations, alternative structures and questions for the founder.",
  "/decisions":
    "Log where the group landed on each deal, including dissent. Each of us then invests individually through a portal.",
};

export default function Home() {
  return (
    <div>
      <h1 className="text-3xl font-semibold">Our neighborhood investing workspace</h1>
      <p className="mt-3 max-w-2xl text-stone-600">
        We research and discuss together; each of us decides and invests individually through a
        registered funding portal. The AI is our analyst, not our advisor: it checks deals against
        the criteria we set.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-lg border border-stone-200 bg-white p-5 transition hover:border-emerald-700"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">
              Step {s.step} · {s.phase}
            </p>
            <h2 className="mt-1 text-lg font-semibold">{s.label}</h2>
            <p className="mt-2 text-sm text-stone-600">{BLURBS[s.href]}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
