import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { notesMarkdown } from "@/lib/chat";
import { listNotes } from "@/lib/chat-store";
import { getCurrentMember } from "@/lib/member";
import { NotesView } from "./notes-view";

export default function NotesPage() {
  return (
    <div>
      <Link href="/questionnaire" className="text-sm text-emerald-800 hover:underline">
        ← Back to the chat
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">My notes</h1>
      <Suspense fallback={<p className="mt-6 text-stone-500">Loading…</p>}>
        <Notes />
      </Suspense>
    </div>
  );
}

async function Notes() {
  await connection(); // always read fresh from the database
  const member = await getCurrentMember();
  if (!member) return null;
  const notes = await listNotes(member.id);
  return <NotesView markdown={notesMarkdown(notes)} notes={notes} />;
}
