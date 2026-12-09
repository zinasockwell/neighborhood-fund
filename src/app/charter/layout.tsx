import Link from "next/link";

const TABS = [
  { href: "/charter", label: "Charter" },
  { href: "/charter/rubric", label: "Scoring rubric" },
  { href: "/charter/structures", label: "Deal structures" },
];

export default function CharterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Setup · step 2</p>
      <h1 className="mt-1 text-3xl font-semibold">Charter, rubric & deal structures</h1>
      <div className="mt-5 flex gap-1 border-b border-stone-200">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="rounded-t-md px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
          >
            {t.label}
          </Link>
        ))}
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
