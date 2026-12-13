CREATE TABLE avatars (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, audience TEXT NOT NULL, tone TEXT NOT NULL,
  niche TEXT NOT NULL, rules TEXT NOT NULL, product TEXT NOT NULL, updated TEXT NOT NULL
) STRICT;
CREATE TABLE memories (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars, kind TEXT NOT NULL,
  body TEXT NOT NULL, origin TEXT NOT NULL, confidence INTEGER NOT NULL, created TEXT NOT NULL
) STRICT;
CREATE TABLE competitors (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars, name TEXT NOT NULL,
  platform TEXT NOT NULL, url TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(avatar,url)
) STRICT;
CREATE TABLE sources (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars, competitor TEXT REFERENCES competitors,
  title TEXT NOT NULL, platform TEXT NOT NULL, url TEXT, transcript TEXT, mime TEXT,
  digest TEXT NOT NULL, consentAt TEXT NOT NULL, UNIQUE(avatar,digest)
) STRICT;
CREATE TABLE tasks (
  id TEXT PRIMARY KEY, day TEXT NOT NULL, avatar TEXT NOT NULL REFERENCES avatars, title TEXT NOT NULL,
  minutes INTEGER NOT NULL, reason TEXT NOT NULL, evidence TEXT NOT NULL, deliverable TEXT NOT NULL,
  action TEXT NOT NULL, position INTEGER NOT NULL, planKey TEXT UNIQUE,
  locked INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open', created TEXT NOT NULL
) STRICT;
CREATE INDEX tasks_day ON tasks(day,position);
CREATE TABLE events (
  id INTEGER PRIMARY KEY, task TEXT NOT NULL REFERENCES tasks, day TEXT NOT NULL,
  action TEXT NOT NULL, detail TEXT NOT NULL, created TEXT NOT NULL
) STRICT;
CREATE TABLE runs (
  id TEXT PRIMARY KEY, source TEXT NOT NULL REFERENCES sources ON DELETE CASCADE,
  fingerprint TEXT NOT NULL UNIQUE, context TEXT NOT NULL, mode TEXT NOT NULL, version TEXT NOT NULL,
  status TEXT NOT NULL, stage TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 1,
  analysis TEXT, pack TEXT, error TEXT, created TEXT NOT NULL, updated TEXT NOT NULL
) STRICT;
CREATE TABLE calls (
  id TEXT PRIMARY KEY, run TEXT REFERENCES runs ON DELETE SET NULL, stage TEXT NOT NULL,
  provider TEXT NOT NULL, model TEXT NOT NULL, day TEXT NOT NULL, created TEXT NOT NULL,
  status TEXT NOT NULL, micros INTEGER NOT NULL, input INTEGER, output INTEGER, ms INTEGER, error TEXT
) STRICT;
CREATE INDEX calls_day ON calls(day);
CREATE TABLE snapshots (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars, competitor TEXT REFERENCES competitors,
  platform TEXT NOT NULL, url TEXT NOT NULL, published TEXT NOT NULL, observed TEXT NOT NULL,
  hours INTEGER NOT NULL, views INTEGER NOT NULL, likes INTEGER, sales INTEGER, created TEXT NOT NULL,
  UNIQUE(avatar,url,hours)
) STRICT;
PRAGMA user_version=1;
