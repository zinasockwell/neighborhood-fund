export function ComingSoon({
  title,
  phase,
  summary,
  steps,
}: {
  title: string;
  phase: string;
  summary: string;
  steps: string[];
}) {
  return (
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">{phase}</p>
      <h1 className="mt-1 text-3xl font-semibold">{title}</h1>
      <p className="mt-3 max-w-2xl text-stone-600">{summary}</p>
      <div className="mt-8 rounded-lg border border-dashed border-stone-300 bg-white p-6">
        <p className="text-sm font-medium text-stone-500">Being built. This page will:</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-stone-700">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
