import { Suspense } from "react";
import { MEMBERS } from "@/config/members";
import { chooseMember } from "./actions";

async function MemberButtons({ searchParams }: { searchParams: PageProps<"/who">["searchParams"] }) {
  const { next } = await searchParams;
  return (
    <form action={chooseMember} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
      {MEMBERS.map((m) => (
        <button
          key={m.id}
          type="submit"
          name="member"
          value={m.id}
          className="rounded-lg border border-stone-200 bg-white px-4 py-3 text-left font-medium hover:border-emerald-700"
        >
          {m.name}
        </button>
      ))}
    </form>
  );
}

export default function WhoPage({ searchParams }: PageProps<"/who">) {
  return (
    <div className="mx-auto mt-10 w-full max-w-md">
      <h1 className="text-2xl font-semibold">Who are you?</h1>
      <p className="mt-2 mb-8 text-stone-600">
        Pick your name so your answers are saved to your profile. This browser will remember you.
      </p>
      <Suspense>
        <MemberButtons searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
