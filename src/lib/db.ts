import { neon } from "@neondatabase/serverless";

// The Neon Postgres database Vercel connected to this project.
// DATABASE_URL is set by Vercel (and in .env.local for local development).
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Connect the Neon database in Vercel.");
  return neon(url);
}

// Create our tables if they don't exist yet. Cheap to call; runs once per
// server instance.
let ready: Promise<void> | undefined;
export function ensureSchema() {
  ready ??= (async () => {
    const sql = db();
    await sql`
      CREATE TABLE IF NOT EXISTS questionnaire_responses (
        member_id    text PRIMARY KEY,
        answers      jsonb NOT NULL,
        submitted_at timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now()
      )`;
  })().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}
