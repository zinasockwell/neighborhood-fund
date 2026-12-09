import OpenAI from "openai";
import type { z } from "zod";

// Shared plumbing for the AI features: one client for the course endpoint, and
// one way to ask for strict JSON and check what comes back.

// The course endpoint only allows this model (others return "Model not allowed").
export const DEFAULT_MODEL = "gpt-4o-mini";

export function makeClient() {
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    timeout: 60_000,
    maxRetries: 1,
  });
}

export type ChatClient = Pick<OpenAI, "chat">;

export type JsonFormat = {
  type: "json_schema";
  json_schema: { name: string; strict: true; schema: Record<string, unknown> };
};

export async function completeJson<S extends z.ZodType>(opts: {
  client?: ChatClient;
  model?: string;
  system: string;
  user: string;
  format: JsonFormat;
  schema: S;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ data: z.infer<S>; model: string }> {
  const client = opts.client ?? makeClient();
  const model = opts.model ?? process.env.OPENAI_MODEL ?? DEFAULT_MODEL;

  const completion = await client.chat.completions.create({
    model,
    temperature: opts.temperature ?? 0.3,
    max_tokens: opts.maxTokens ?? 2000,
    response_format: opts.format,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });

  // The course endpoint answers a disallowed model with a bare string, not an error.
  const content = (completion as { choices?: { message?: { content?: string | null } }[] })?.choices?.[0]?.message
    ?.content;
  if (typeof content !== "string") {
    throw new Error(
      typeof completion === "string"
        ? `The AI endpoint refused the request: ${completion}`
        : "The AI endpoint returned an unexpected response.",
    );
  }
  try {
    return { data: opts.schema.parse(JSON.parse(content)), model };
  } catch {
    throw new Error("The AI's answer wasn't in the expected format.");
  }
}
