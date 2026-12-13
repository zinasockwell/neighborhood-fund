"use client";

import Markdown from "react-markdown";

// A markdown document on a card, with a download button.
export function MarkdownDoc({ markdown, filename }: { markdown: string; filename: string }) {
  function download() {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: filename }).click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <article className="mt-6 max-w-2xl rounded-lg border border-stone-200 bg-white p-6 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
        <Markdown>{markdown}</Markdown>
      </article>
      <div className="mt-4">
        <button onClick={download} className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white">
          Download as .md
        </button>
      </div>
    </>
  );
}
