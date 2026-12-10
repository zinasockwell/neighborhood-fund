import { COVER, type Evidence } from "@/lib/score";

export function Quotes({ evidence }: { evidence: Evidence[] }) {
  return evidence.map((e, i) => (
    <blockquote key={i} className="mt-3 border-l-2 border-emerald-700 pl-3 text-sm text-stone-700">
      “{e.quote}”<span className="ml-2 text-stone-500">{e.doc === COVER ? e.doc : `${e.doc}, page ${e.page}`}</span>
    </blockquote>
  ));
}
