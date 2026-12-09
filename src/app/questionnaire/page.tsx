import Link from "next/link";
import { Suspense } from "react";
import { MEMBERS } from "@/config/members";
import { QUESTIONS } from "@/config/questions";
import { getCurrentMember } from "@/lib/member";
import { getAnswers, submittedMemberIds } from "@/lib/questionnaire";
import { QuestionnaireForm } from "./questionnaire-form";

export default function QuestionnairePage() {
  return (
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Setup · step 1</p>
      <h1 className="mt-1 text-3xl font-semibold">Member questionnaire</h1>
      <p className="mt-3 max-w-2xl text-stone-600">
        Your answers are private: only you can see them. The group will only see an anonymous
        summary of where we agree and differ, plus an agenda for our meeting.
      </p>
      <Suspense fallback={<p className="mt-8 text-stone-500">Loading…</p>}>
        <Questionnaire />
      </Suspense>
    </div>
  );
}

async function Questionnaire() {
  const member = await getCurrentMember();
  if (!member) return null;
  const [initial, submitted] = await Promise.all([getAnswers(member.id), submittedMemberIds()]);

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        {MEMBERS.map((m) => (
          <span
            key={m.id}
            className={`rounded-full px-3 py-1 text-sm ${
              submitted.has(m.id) ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-500"
            }`}
          >
            {m.name} {submitted.has(m.id) ? "✓ answered" : "· not yet"}
          </span>
        ))}
      </div>
      <p className="mt-6">
        <Link href="/questionnaire/summary" className="font-medium text-emerald-800 hover:underline">
          See the group summary & meeting agenda →
        </Link>
      </p>
      <div className="mt-8">
        <QuestionnaireForm questions={QUESTIONS} initial={initial} />
      </div>
    </>
  );
}
