"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createPdfReader } from "@/lib/read-pdf";
import { addDocument, createDeal } from "./actions";

// With no dealId this starts a new deal (cover file required).
// With a dealId it adds more PDFs to that deal.
export function UploadForm({ dealId }: { dealId?: number }) {
  const router = useRouter();
  const cover = useRef<HTMLInputElement>(null);
  const pdfs = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const xml = cover.current?.files?.[0];
    const files = Array.from(pdfs.current?.files ?? []);
    if (!dealId && !xml) return setErrors(["Choose the cover file, primary_doc.xml."]);
    if (dealId && !files.length) return setErrors(["Choose at least one PDF."]);

    setBusy(true);
    setErrors([]);
    const failed: string[] = [];
    const reader = createPdfReader();
    try {
      let id = dealId;
      if (!id) {
        setStatus("Reading the cover file…");
        const made = await createDeal(await xml!.text());
        if (!made.ok) return setErrors([made.error]);
        id = made.id;
      }
      for (const [i, file] of files.entries()) {
        const label = `${file.name} (${i + 1} of ${files.length})`;
        try {
          const pages = await reader.read(file, (n, total) => setStatus(`Reading ${label}, page ${n} of ${total}…`));
          const saved = await addDocument(id, { name: file.name, pages });
          if (!saved.ok) failed.push(saved.error);
        } catch (err) {
          console.error(err);
          failed.push(`Couldn't read ${file.name}.`);
        }
      }
      if (failed.length) setErrors(failed);
      if (!dealId && !failed.length) router.push(`/deals/${id}`);
      else router.refresh();
    } catch (err) {
      console.error(err);
      setErrors(["Something went wrong. Please try again."]);
    } finally {
      await reader.close();
      setStatus("");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-stone-200 bg-white p-5">
      {!dealId && (
        <label className="block text-sm">
          <span className="font-medium">Cover file (primary_doc.xml)</span>
          <input ref={cover} type="file" accept=".xml" disabled={busy} className="mt-1 block w-full" />
        </label>
      )}
      <label className="block text-sm">
        <span className="font-medium">PDF documents (select all of them at once)</span>
        <input ref={pdfs} type="file" accept=".pdf" multiple disabled={busy} className="mt-1 block w-full" />
      </label>
      <button disabled={busy} className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        {busy ? "Working…" : dealId ? "Add PDFs" : "Add deal"}
      </button>
      <p role="status" className="text-sm text-stone-600">
        {status && `${status} Keep this tab open.`}
      </p>
      {errors.map((m) => (
        <p key={m} className="text-sm text-red-700">
          {m}
        </p>
      ))}
    </form>
  );
}
