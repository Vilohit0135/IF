// Creates the Idea Factory tables. Safe to re-run: every statement is idempotent.
// Usage: npm run db:migrate
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add it to .env.local first.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const statements = [
  // People who have signed in. Email is stored lowercased.
  `CREATE TABLE IF NOT EXISTS users (
     id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     email      TEXT NOT NULL UNIQUE,
     name       TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,

  // One pending sign-in code per email. Only a hash of the code is stored.
  `CREATE TABLE IF NOT EXISTS otp_codes (
     email        TEXT PRIMARY KEY,
     code_hash    TEXT NOT NULL,
     expires_at   TIMESTAMPTZ NOT NULL,
     attempts     INTEGER NOT NULL DEFAULT 0,
     last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,

  // Signed-in browser sessions. Only a hash of the cookie token is stored.
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at TIMESTAMPTZ NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id)`,

  // The ideas shown in the gallery. `alias` is the URL slug: /app/{alias}.
  `CREATE TABLE IF NOT EXISTS ideas (
     id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     alias            TEXT NOT NULL UNIQUE
                      CHECK (alias ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
     name             TEXT NOT NULL,
     pitch            TEXT NOT NULL,
     summary          TEXT NOT NULL DEFAULT '',
     audience         TEXT NOT NULL DEFAULT '',
     built_by         TEXT NOT NULL DEFAULT '',
     tags             TEXT[] NOT NULL DEFAULT '{}',
     problem          TEXT NOT NULL DEFAULT '',
     how_it_works     TEXT NOT NULL DEFAULT '',
     cover_updated_at TIMESTAMPTZ,
     created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,

  // Cover images live apart from ideas so list queries never load the bytes.
  `CREATE TABLE IF NOT EXISTS idea_covers (
     idea_id INTEGER PRIMARY KEY REFERENCES ideas(id) ON DELETE CASCADE,
     mime    TEXT NOT NULL,
     bytes   BYTEA NOT NULL
   )`,

  // One like per person per idea.
  `CREATE TABLE IF NOT EXISTS idea_likes (
     idea_id    INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (idea_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idea_likes_user_id_idx ON idea_likes (user_id)`,

  // Comments, each tied to its idea and its author.
  `CREATE TABLE IF NOT EXISTS idea_comments (
     id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     idea_id    INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idea_comments_idea_idx
     ON idea_comments (idea_id, created_at DESC)`,

  // When an idea's related list was last worked out. NULL means never.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS related_at TIMESTAMPTZ`,

  // The AI's pick of related ideas for each idea, best first, each with a one-line reason.
  `CREATE TABLE IF NOT EXISTS idea_related (
     idea_id    INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
     related_id INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
     position   SMALLINT NOT NULL,
     reason     TEXT NOT NULL,
     PRIMARY KEY (idea_id, related_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idea_related_related_id_idx ON idea_related (related_id)`,

  // Every "describe your problem" search. An 'unmet' row is a need no idea covers yet;
  // an 'unclear' one found nothing either, but did not read as a work task. Admins see both.
  `CREATE TABLE IF NOT EXISTS idea_searches (
     id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     query       TEXT NOT NULL CHECK (char_length(query) BETWEEN 1 AND 500),
     outcome     TEXT NOT NULL CHECK (outcome IN ('matched', 'unmet', 'unclear')),
     matched_ids INTEGER[] NOT NULL DEFAULT '{}',
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idea_searches_user_idx
     ON idea_searches (user_id, created_at DESC)`,

  // Ideas a person has saved to come back to. The list is theirs alone: it shows on
  // their profile and is never counted in public.
  `CREATE TABLE IF NOT EXISTS idea_saves (
     idea_id    INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (idea_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idea_saves_user_idx ON idea_saves (user_id, created_at DESC)`,

  // What the profile needs to list where someone is signed in: a number to name each
  // session by (the token hash never leaves the server) and the browser it started in.
  `ALTER TABLE sessions ADD COLUMN IF NOT EXISTS id INTEGER GENERATED ALWAYS AS IDENTITY`,
  `CREATE UNIQUE INDEX IF NOT EXISTS sessions_id_idx ON sessions (id)`,
  `ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_agent TEXT`,

  // The sections of an idea's details page that came after the first version.
  // `problem`, `outcomes` and `how_it_works` are written one item per line.
  // `contact` is an email address or a link: where "Talk to the team" leads.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS outcomes TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS example_input TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS example_output TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS works_with TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS human_role TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS data_note TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS contact TEXT NOT NULL DEFAULT ''`,

  // How well the idea's text reads, as marked by the AI. `scores` holds each field's
  // marks with a hash of the text they were given for; `score` is their average,
  // from 0 to 100, and NULL while nothing has been scored.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS scores JSONB NOT NULL DEFAULT '{}'`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS score SMALLINT`,

  // Ideas an admin has had scored before deciding whether to build them. `input` is
  // what they wrote, `assessment` what came back (the marks, the evidence and the ways
  // to improve it) and `score` its overall mark out of 100. `draft` is the page text
  // written when the idea is converted, and `idea_id` the gallery idea it became.
  `CREATE TABLE IF NOT EXISTS idea_candidates (
     id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
     title      TEXT NOT NULL,
     input      JSONB NOT NULL,
     assessment JSONB NOT NULL,
     score      SMALLINT,
     draft      JSONB,
     idea_id    INTEGER REFERENCES ideas(id) ON DELETE SET NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idea_candidates_created_idx
     ON idea_candidates (created_at DESC)`,

  // "Who else does this": companies and products that already offer something like the
  // idea, each as {name, offers, url}. `similar_at` is when the list was settled, by a
  // web search or by an admin; while it is NULL the idea's page searches on its next visit.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS similar_solutions JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS similar_at TIMESTAMPTZ`,

  // "Where we go further": what the idea improves on, what that changes for the person
  // using it (both one item per line) and the main selling point.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS improvements TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS user_gain TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS selling_point TEXT NOT NULL DEFAULT ''`,

  // Where the idea's app is hosted. /app/{alias}, which the Launch buttons open,
  // forwards there. Empty while the app isn't live.
  `ALTER TABLE ideas ADD COLUMN IF NOT EXISTS app_url TEXT NOT NULL DEFAULT ''`,
];

for (const statement of statements) {
  await sql.query(statement);
  const label = statement
    .replace(/\s+/g, " ")
    .match(/^(?:CREATE \w+ IF NOT EXISTS|ALTER TABLE \w+ ADD COLUMN IF NOT EXISTS) (\w+)/);
  console.log(`ok  ${label ? label[1] : statement.slice(0, 40)}`);
}

console.log("Database is up to date.");
