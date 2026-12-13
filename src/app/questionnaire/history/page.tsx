import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { answersMarkdown } from "@/lib/chat";
import { getCurrentMember } from "@/lib/member";
import { listVersions } from "@/lib/questionnaire";
import { MarkdownDoc } from "../markdown-doc";

export default function HistoryPage() {
  return (
    <div>
      <Link href="/questionnaire" className="text-sm text-emerald-800 hover:underline">
        ← Back to the chat
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">My earlier answers</h1>
      <Suspense fallback={<p className="mt-6 text-stone-500">Loading…</p>}>
        <History />
      </Suspense>
    </div>
  );
}

async function History() {
  await connection(); // always read fresh from the database
  const member = await getCurrentMember();
  if (!member) return null;
  return <MarkdownDoc markdown={answersMarkdown(await listVersions(member.id))} filename="my-questionnaire-answers.md" />;
}
