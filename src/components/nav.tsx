import Link from "next/link";

export const SECTIONS = [
  { href: "/questionnaire", label: "Questionnaire", phase: "Setup", step: 1 },
  { href: "/charter", label: "Charter & rubric", phase: "Setup", step: 2 },
  { href: "/deals", label: "Deals", phase: "Each deal", step: 3 },
  { href: "/decisions", label: "Decisions", phase: "Each deal", step: 4 },
] as const;

export function Nav() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
        <Link href="/" className="mr-4 font-semibold text-emerald-900">
          Neighborhood Fund
        </Link>
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} className="text-sm text-stone-600 hover:text-stone-900">
            {s.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
