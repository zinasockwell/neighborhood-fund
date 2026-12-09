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
    // One transaction holding a lock: if several requests start at once on a
    // fresh database, only one creates the tables at a time. Without the lock,
    // Postgres can reject concurrent CREATE TABLE IF NOT EXISTS calls.
    await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(7452301)`,
      sql`
        CREATE TABLE IF NOT EXISTS questionnaire_responses (
          member_id    text PRIMARY KEY,
          answers      jsonb NOT NULL,
          submitted_at timestamptz NOT NULL DEFAULT now(),
          updated_at   timestamptz NOT NULL DEFAULT now()
        )`,
      sql`
        CREATE TABLE IF NOT EXISTS questionnaire_summaries (
          id           bigserial PRIMARY KEY,
          created_at   timestamptz NOT NULL DEFAULT now(),
          created_by   text NOT NULL,
          fingerprint  text NOT NULL,
          member_count int NOT NULL,
          model        text NOT NULL,
          result       jsonb NOT NULL
        )`,
    ]);
  })().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}
