"use client";

import Markdown from "react-markdown";
import type { Note } from "@/lib/chat";
import { removeNote } from "./actions";

export function NotesView({ markdown, notes }: { markdown: string; notes: Note[] }) {
  function download() {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-questionnaire-notes.md" });
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div>
      <article className="mt-6 max-w-2xl rounded-lg border border-stone-200 bg-white p-6 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        <Markdown>{markdown}</Markdown>
      </article>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button onClick={download} className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white">
          Download as .md
        </button>
      </div>
      {notes.length > 0 && (
        <details className="mt-6 max-w-2xl text-sm">
          <summary className="cursor-pointer text-stone-600">Remove an entry</summary>
          <ul className="mt-3 space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-4 rounded-md bg-stone-50 px-3 py-2">
                <span className="line-clamp-2">{n.text}</span>
                <button onClick={() => removeNote(n.id)} className="shrink-0 text-red-700 underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
