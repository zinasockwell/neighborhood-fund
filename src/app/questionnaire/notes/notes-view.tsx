"use client";

import { MarkdownDoc } from "../markdown-doc";
import type { Note } from "@/lib/chat";
import { removeNote } from "./actions";

export function NotesView({ markdown, notes }: { markdown: string; notes: Note[] }) {
  return (
    <div>
      <MarkdownDoc markdown={markdown} filename="my-questionnaire-notes.md" />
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
