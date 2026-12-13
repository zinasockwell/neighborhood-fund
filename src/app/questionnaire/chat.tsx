"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, type Question } from "@/config/questions";
import type { Source } from "@/config/sources";
import type { Answers, AnswerValue, MultiAnswer } from "@/lib/answers";
import { answeredCount, describeAnswer, firstUnanswered, isComplete } from "@/lib/chat";
import { finishQuestionnaire, saveQuestionNote, sendMessage, startOver, tapAnswer, type Saved } from "./chat-actions";

type Msg =
  | { id: number; from: "bot" | "me"; text: string; help?: string }
  | { id: number; from: "bot"; kind: "sources"; asked: string; sources: Source[]; noted?: boolean; questionId: string | null };

const bubble = "max-w-[85%] rounded-2xl px-4 py-2.5";
const chip =
  "rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm hover:border-emerald-700 disabled:opacity-50";

export function Chat({ name, initial, finished }: { name: string; initial: Answers; finished: boolean }) {
  const next = useRef(100); // 0 and 1 are used by the opening messages
  const mk = (): number => next.current++;
  const [answers, setAnswers] = useState<Answers>(initial);
  const [current, setCurrent] = useState<string | "review" | "done">(() => firstUnanswered(initial)?.id ?? "review");
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    const count = answeredCount(initial);
    const q = firstUnanswered(initial);
    const hello =
      count === 0
        ? `Hi ${name}. I'll ask ${QUESTIONS.length} questions, one at a time. Tap an answer or type your own. If you want to add nuance, just say it and I'll keep it in your private notes. If you ask me a question, I can't explain things myself, but I'll point you to sources.`
        : `Welcome back, ${name}. You've answered ${count} of ${QUESTIONS.length}.`;
    const first: Msg[] = [{ id: 0, from: "bot", text: hello }];
    return q
      ? [...first, { id: 1, from: "bot", text: q.prompt, help: q.help }]
      : [...first, { id: 1, from: "bot", text: "Here are your answers. Change any, then save." }];
  });
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [picks, setPicks] = useState<string[]>([]); // multi / rank selections in progress
  const [other, setOther] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    started.current = true;
  }, [msgs, current]);

  const bot = (text: string, help?: string) => setMsgs((m) => [...m, { id: mk(), from: "bot", text, help }]);
  const me = (text: string) => setMsgs((m) => [...m, { id: mk(), from: "me", text }]);

  function goNext(a: Answers, after?: string) {
    const q = firstUnanswered(a);
    setPicks([]);
    setOther("");
    if (q) {
      setCurrent(q.id);
      bot(q.prompt, q.help);
    } else {
      setCurrent("review");
      bot(after ?? "That's all of them. Here are your answers. Change any, then save.");
    }
  }

  function record(s: Saved): Answers {
    const a = { ...answers, [s.questionId]: s.value };
    setAnswers(a);
    return a;
  }

  async function tap(q: Question, value: unknown) {
    if (busy) return;
    setBusy(true);
    const shown = describeAnswer(q, value as AnswerValue);
    const res = await tapAnswer(q.id, value);
    setBusy(false);
    if (!res.ok) return bot(res.error);
    me(shown);
    goNext(record(res.saved));
  }

  async function send() {
    const text = typed.trim();
    if (!text || busy || current === "review" || current === "done") return;
    const q = QUESTIONS.find((x) => x.id === current)!;
    setTyped("");
    me(text);
    setBusy(true);
    const res = await sendMessage(q.id, text);
    setBusy(false);
    if (!res.ok) return bot(res.error);

    const lines: string[] = [];
    let a = answers;
    if (res.saved) {
      a = record(res.saved);
      lines.push(`Got it: ${describeAnswer(q, res.saved.value)}.`);
    }
    if (res.commentSaved) lines.push("I kept your comment in your notes.");
    if (res.asked) {
      setMsgs((m) => [
        ...m,
        ...(lines.length ? [{ id: mk(), from: "bot" as const, text: lines.join(" ") }] : []),
        { id: mk(), from: "bot", kind: "sources", asked: res.asked!.text, sources: res.asked!.sources, questionId: q.id },
      ]);
      if (res.saved) goNext(a);
      else bot(`Back to the question: ${q.prompt}`);
      return;
    }
    if (res.saved) {
      if (lines.length) bot(lines.join(" "));
      return goNext(a);
    }
    if (res.commentSaved) return bot(`${lines.join(" ")} Now, to answer: ${q.prompt}`);
    bot("I couldn't tell which answer you meant. Tap one of the options, or say it another way.");
  }

  async function noteQuestion(id: number) {
    const m = msgs.find((x) => x.id === id);
    if (!m || !("kind" in m)) return;
    const res = await saveQuestionNote(m.questionId, m.asked);
    if (res.ok) setMsgs((all) => all.map((x) => (x.id === id && "kind" in x ? { ...x, noted: true } : x)));
  }

  async function finish() {
    setBusy(true);
    const res = await finishQuestionnaire();
    setBusy(false);
    if (!res.ok) return bot(res.error);
    setCurrent("done");
    bot("Saved. You can come back and change anything any time.");
  }

  async function restart() {
    if (busy) return;
    const ok = window.confirm(
      "Start a new pass? Your saved answers are kept, and the group keeps using them until you save the new pass.",
    );
    if (!ok) return;
    setBusy(true);
    const res = await startOver();
    setBusy(false);
    if (!res.ok) return bot("Couldn't start over just now. Please try again.");
    setAnswers({});
    setPicks([]);
    setOther("");
    setCurrent(QUESTIONS[0].id);
    setMsgs((m) => [
      ...m,
      { id: mk(), from: "bot", text: "Starting a new pass. Your earlier answers are saved." },
      { id: mk(), from: "bot", text: QUESTIONS[0].prompt, help: QUESTIONS[0].help },
    ]);
  }

  function change(q: Question) {
    setCurrent(q.id);
    setPicks([]);
    setOther("");
    bot(`Changing your answer. ${q.prompt}`, q.help);
  }

  const q = QUESTIONS.find((x) => x.id === current);
  const count = answeredCount(answers);

  return (
    <div className="mt-6 rounded-lg border border-stone-200 bg-white">
      <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3 text-sm text-stone-600">
        <span>
          {count} of {QUESTIONS.length} answered{finished && current !== "done" ? " · you've submitted before" : ""}
        </span>
        <span className="flex flex-wrap justify-end gap-x-4 gap-y-1">
          {count > 0 && (
            <button onClick={restart} disabled={busy} className="text-emerald-800 hover:underline disabled:opacity-50">
              Start over
            </button>
          )}
          <Link href="/questionnaire/history" className="text-emerald-800 hover:underline">
            Earlier answers
          </Link>
          <Link href="/questionnaire/notes" className="text-emerald-800 hover:underline">
            My notes
          </Link>
          <Link href="/questionnaire/form" className="text-emerald-800 hover:underline">
            Use the plain form
          </Link>
        </span>
      </div>

      <div className="max-h-[32rem] space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {msgs.map((m) =>
          "kind" in m ? (
            <div key={m.id} className={`${bubble} bg-stone-100`}>
              <p className="text-sm text-stone-600">
                I can&apos;t explain this myself, but these may help:
              </p>
              {m.sources.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {m.sources.map((s) => (
                    <li key={s.id}>
                      <a href={s.url} target="_blank" rel="noreferrer" className="font-medium text-emerald-800 underline">
                        {s.title}
                      </a>
                      <span className="block text-sm text-stone-600">
                        {s.publisher}. {s.about}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm">None of my sources clearly covers that.</p>
              )}
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(m.asked.slice(0, 200))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-800 underline"
                >
                  Search the web for it
                </a>
                {m.noted ? (
                  <span className="text-stone-500">Added to your notes</span>
                ) : (
                  <button onClick={() => noteQuestion(m.id)} className="text-emerald-800 underline">
                    Add my question to my notes
                  </button>
                )}
              </p>
            </div>
          ) : (
            <div key={m.id} className={m.from === "me" ? "flex justify-end" : ""}>
              <div className={`${bubble} ${m.from === "me" ? "bg-emerald-800 text-white" : "bg-stone-100"}`}>
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.from === "bot" && m.help && <p className="mt-1 text-sm text-stone-500">{m.help}</p>}
              </div>
            </div>
          ),
        )}

        {current === "review" && (
          <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200">
            {QUESTIONS.map((x, i) => (
              <li key={x.id} className="flex items-start justify-between gap-4 px-4 py-2 text-sm">
                <span>
                  <span className="text-stone-500">
                    {i + 1}. {x.prompt}
                  </span>
                  <span className="block font-medium">{describeAnswer(x, answers[x.id])}</span>
                </span>
                <button onClick={() => change(x)} className="shrink-0 text-emerald-800 underline">
                  Change
                </button>
              </li>
            ))}
          </ul>
        )}
        {current === "done" && (
          <p className="text-sm">
            <Link href="/questionnaire/summary" className="font-medium text-emerald-800 underline">
              See the group summary
            </Link>
            {" · "}
            <Link href="/questionnaire/notes" className="font-medium text-emerald-800 underline">
              Your notes
            </Link>
            {" · "}
            <button onClick={restart} disabled={busy} className="font-medium text-emerald-800 underline disabled:opacity-50">
              Start over
            </button>
          </p>
        )}
        <div ref={end} />
      </div>

      <div className="space-y-3 border-t border-stone-200 px-5 py-4">
        {q && (
          <Choices
            q={q}
            picks={picks}
            setPicks={setPicks}
            other={other}
            setOther={setOther}
            busy={busy}
            onSubmit={(v) => tap(q, v)}
          />
        )}
        {current === "review" && (
          <button
            disabled={busy || !isComplete(answers)}
            onClick={finish}
            className="rounded-md bg-emerald-800 px-5 py-2 font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            {busy ? "Saving…" : finished ? "Save my changes" : "Save my answers"}
          </button>
        )}
        {current !== "review" && current !== "done" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex gap-2"
          >
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={busy}
              maxLength={1500}
              placeholder="Or type an answer, a comment, or a question…"
              aria-label="Type a message"
              className="min-w-0 flex-1 rounded-md border border-stone-300 px-3 py-2 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
            <button disabled={busy || !typed.trim()} className="rounded-md bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-60">
              {busy ? "…" : "Send"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Choices(props: {
  q: Question;
  picks: string[];
  setPicks: (v: string[]) => void;
  other: string;
  setOther: (v: string) => void;
  busy: boolean;
  onSubmit: (value: unknown) => void;
}) {
  const { q, picks, setPicks, busy } = props;
  switch (q.type) {
    case "single":
      return (
        <div className="flex flex-wrap gap-2">
          {q.options.map((o) => (
            <button key={o} disabled={busy} onClick={() => props.onSubmit(o)} className={chip}>
              {o}
            </button>
          ))}
        </div>
      );
    case "rank":
      return (
        <div>
          <p className="mb-2 text-sm text-stone-600">
            Tap in order, most important first.
            {picks.length > 0 && ` So far: ${picks.map((p, i) => `${i + 1}. ${p}`).join("  ")}`}
          </p>
          <div className="flex flex-wrap gap-2">
            {q.items
              .filter((i) => !picks.includes(i))
              .map((item) => (
                <button
                  key={item}
                  disabled={busy}
                  onClick={() => {
                    const next = [...picks, item];
                    if (next.length === q.items.length - 1) {
                      // The last one is whatever is left.
                      props.onSubmit([...next, q.items.find((i) => !next.includes(i))!]);
                    } else setPicks(next);
                  }}
                  className={chip}
                >
                  {item}
                </button>
              ))}
            {picks.length > 0 && (
              <button onClick={() => setPicks([])} className="text-sm text-emerald-800 underline">
                Start over
              </button>
            )}
          </div>
        </div>
      );
    case "multi":
      return (
        <div>
          <div className="flex flex-wrap gap-2">
            {q.options.map((o) => {
              const on = picks.includes(o);
              return (
                <button
                  key={o}
                  disabled={busy}
                  aria-pressed={on}
                  onClick={() => setPicks(on ? picks.filter((p) => p !== o) : [...picks, o])}
                  className={`${chip} ${on ? "border-emerald-700 bg-emerald-50" : ""}`}
                >
                  {on ? "✓ " : ""}
                  {o}
                </button>
              );
            })}
          </div>
          {q.otherText && (
            <input
              value={props.other}
              onChange={(e) => props.setOther(e.target.value)}
              placeholder="Something else? (optional)"
              className="mt-3 w-full rounded-md border border-stone-300 px-3 py-1.5 text-sm"
            />
          )}
          <button
            disabled={busy}
            onClick={() => props.onSubmit({ selected: q.options.filter((o) => picks.includes(o)), other: props.other } satisfies MultiAnswer)}
            className="mt-3 rounded-md bg-emerald-800 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {picks.length || props.other.trim() ? "Done" : "None of these"}
          </button>
        </div>
      );
    case "text":
      return (
        <button disabled={busy} onClick={() => props.onSubmit("")} className={chip}>
          Nothing to add
        </button>
      );
  }
}
