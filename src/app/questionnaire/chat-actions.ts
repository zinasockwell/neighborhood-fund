"use server";

import { revalidatePath } from "next/cache";
import { QUESTIONS } from "@/config/questions";
import type { Source } from "@/config/sources";
import type { AnswerValue } from "@/lib/answers";
import { checkAnswer, isComplete } from "@/lib/chat";
import { readMessage } from "@/lib/chat-ai";
import { addNote, finishDraft, getWorkingAnswers, saveDraftAnswer, startOverDraft } from "@/lib/chat-store";
import { getCurrentMember } from "@/lib/member";

const MAX_MESSAGE = 1500;
const question = (id: unknown) => QUESTIONS.find((q) => q.id === id);

export type Saved = { questionId: string; value: AnswerValue };
export type TapResult = { ok: true; saved: Saved } | { ok: false; error: string };

// A tapped or chosen answer. No AI involved.
export async function tapAnswer(questionId: string, value: unknown): Promise<TapResult> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, error: "Pick your name first." };
  const q = question(questionId);
  if (!q) return { ok: false, error: "Unknown question." };
  const checked = checkAnswer(q, value);
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    await saveDraftAnswer(member.id, q.id, checked.value);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Couldn't save that. Please try again." };
  }
  return { ok: true, saved: { questionId: q.id, value: checked.value } };
}

export type MessageResult =
  | {
      ok: true;
      saved?: Saved;
      commentSaved: boolean;
      // Set when the person asked something: sources to read, never an explanation.
      asked?: { text: string; sources: Source[] };
    }
  | { ok: false; error: string };

// Something typed. The AI reads it; code decides what is saved.
export async function sendMessage(questionId: string, text: string): Promise<MessageResult> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, error: "Pick your name first." };
  const q = question(questionId);
  const message = typeof text === "string" ? text.trim() : "";
  if (!q || !message) return { ok: false, error: "Type something first." };
  if (message.length > MAX_MESSAGE) return { ok: false, error: `Keep messages under ${MAX_MESSAGE} characters.` };

  let reading;
  try {
    reading = await readMessage(q, message);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "I couldn't read that just now. You can still tap an answer." };
  }

  try {
    let saved: Saved | undefined;
    if (reading.answer !== undefined) {
      await saveDraftAnswer(member.id, q.id, reading.answer);
      saved = { questionId: q.id, value: reading.answer };
    }
    // Their own words are kept as a note, never rewritten.
    const keepAsComment = reading.addsNuance && !(q.type === "text" && saved);
    if (keepAsComment) await addNote(member.id, q.id, "comment", message);
    revalidatePath("/questionnaire/notes");
    return {
      ok: true,
      saved,
      commentSaved: keepAsComment,
      asked: reading.hasQuestion ? { text: message, sources: reading.sources } : undefined,
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Couldn't save that. Please try again." };
  }
}

// "Add my question to my notes": a question they want to look into later.
export async function saveQuestionNote(questionId: string | null, text: string): Promise<{ ok: boolean }> {
  const member = await getCurrentMember();
  const message = typeof text === "string" ? text.trim().slice(0, MAX_MESSAGE) : "";
  if (!member || !message) return { ok: false };
  try {
    await addNote(member.id, question(questionId)?.id ?? null, "question", message);
    revalidatePath("/questionnaire/notes");
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}

// Turns the draft into the member's finished answers.
export async function finishQuestionnaire(): Promise<{ ok: true } | { ok: false; error: string }> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, error: "Pick your name first." };
  try {
    const answers = await getWorkingAnswers(member.id);
    if (!isComplete(answers)) return { ok: false, error: "A few questions still need an answer." };
    await finishDraft(member.id, answers);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Couldn't save your answers. Please try again." };
  }
  revalidatePath("/questionnaire");
  return { ok: true };
}

// Begin a new pass. Earlier saved answers are kept (see the history page).
export async function startOver(): Promise<{ ok: boolean }> {
  const member = await getCurrentMember();
  if (!member) return { ok: false };
  try {
    await startOverDraft(member.id);
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}
