import { Suspense } from "react";
import { LoginForm } from "./login-form";

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : "/"} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto mt-16 w-full max-w-sm">
      <h1 className="text-2xl font-semibold text-stone-900">Neighborhood Fund</h1>
      <p className="mt-2 mb-8 text-stone-600">
        Our group&apos;s workspace for evaluating local small-business investments.
      </p>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
