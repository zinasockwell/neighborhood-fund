import Link from "next/link";
import { Suspense } from "react";
import { QUESTIONS } from "@/config/questions";
import { getCurrentMember } from "@/lib/member";
import { getAnswers } from "@/lib/questionnaire";
import { QuestionnaireForm } from "../questionnaire-form";

export default function PlainFormPage() {
  return (
    <div>
      <Link href="/questionnaire" className="text-sm text-emerald-800 hover:underline">
        ← Back to the chat
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">Questionnaire, plain form</h1>
      <p className="mt-3 max-w-2xl text-stone-600">
        The same questions on one page. Your answers are private. Saving here replaces your answers.
      </p>
      <Suspense fallback={<p className="mt-8 text-stone-500">Loading…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const member = await getCurrentMember();
  if (!member) return null;
  return (
    <div className="mt-8">
      <QuestionnaireForm questions={QUESTIONS} initial={await getAnswers(member.id)} />
    </div>
  );
}
