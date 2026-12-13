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
      // Every save of the charter is a new row, so nothing is ever lost.
      sql`
        CREATE TABLE IF NOT EXISTS charters (
          id         bigserial PRIMARY KEY,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          content    jsonb NOT NULL
        )`,
      // Rubric versions. At most one is active: the one used to score deals.
      sql`
        CREATE TABLE IF NOT EXISTS rubrics (
          id         bigserial PRIMARY KEY,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          charter_id bigint NOT NULL,
          source     text NOT NULL,
          feedback   text,
          model      text,
          is_active  boolean NOT NULL DEFAULT false,
          content    jsonb NOT NULL
        )`,
      // One row per company; facts come from its Form C cover file.
      sql`
        CREATE TABLE IF NOT EXISTS deals (
          id         bigserial PRIMARY KEY,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          cik        text NOT NULL UNIQUE,
          facts      jsonb NOT NULL
        )`,
      // The words of each uploaded PDF, page by page, so findings can cite pages.
      sql`
        CREATE TABLE IF NOT EXISTS deal_documents (
          deal_id bigint NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
          name    text NOT NULL,
          pages   jsonb NOT NULL,
          PRIMARY KEY (deal_id, name)
        )`,
      // Every scoring run of a deal.
      sql`
        CREATE TABLE IF NOT EXISTS deal_analyses (
          id         bigserial PRIMARY KEY,
          deal_id    bigint NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          model      text NOT NULL,
          content    jsonb NOT NULL
        )`,
      // Alternative structures and founder questions, every run kept.
      sql`
        CREATE TABLE IF NOT EXISTS deal_ideas (
          id         bigserial PRIMARY KEY,
          deal_id    bigint NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          model      text NOT NULL,
          content    jsonb NOT NULL
        )`,
      // Decision log. Each member's view of a deal; a change adds a row.
      sql`
        CREATE TABLE IF NOT EXISTS deal_views (
          id         bigserial PRIMARY KEY,
          deal_id    bigint NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
          member_id  text NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          stance     text NOT NULL,
          reason     text NOT NULL,
          amount     numeric
        )`,
      // Where the group landed, including dissent; a change adds a row.
      sql`
        CREATE TABLE IF NOT EXISTS deal_outcomes (
          id         bigserial PRIMARY KEY,
          deal_id    bigint NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
          created_at timestamptz NOT NULL DEFAULT now(),
          created_by text NOT NULL,
          outcome    text NOT NULL,
          summary    text NOT NULL,
          dissent    text NOT NULL
        )`,
      // Answers given in the chat before the member finishes. Only a finished
      // questionnaire is written to questionnaire_responses.
      sql`
        CREATE TABLE IF NOT EXISTS questionnaire_drafts (
          member_id  text PRIMARY KEY,
          answers    jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )`,
      // Every saved pass of a member's answers, so redoing the questionnaire never
      // loses an earlier pass. questionnaire_responses stays the current one.
      sql`
        CREATE TABLE IF NOT EXISTS questionnaire_versions (
          id         bigserial PRIMARY KEY,
          member_id  text NOT NULL,
          answers    jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        )`,
      // Answers saved before history existed become each member's first pass.
      sql`
        INSERT INTO questionnaire_versions (member_id, answers, created_at)
        SELECT r.member_id, r.answers, r.updated_at FROM questionnaire_responses r
        WHERE NOT EXISTS (SELECT 1 FROM questionnaire_versions v WHERE v.member_id = r.member_id)`,
      // A member's own notes from the chat. Private to them.
      sql`
        CREATE TABLE IF NOT EXISTS questionnaire_notes (
          id          bigserial PRIMARY KEY,
          member_id   text NOT NULL,
          question_id text,
          kind        text NOT NULL,
          text        text NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now()
        )`,
    ]);
  })().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}
