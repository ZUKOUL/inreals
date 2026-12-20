CREATE TABLE editorial_sets (
  avatar TEXT PRIMARY KEY REFERENCES avatars, imported TEXT NOT NULL,
  data TEXT NOT NULL CHECK(json_valid(data))
) STRICT;
CREATE TABLE channels (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars,
  name TEXT NOT NULL COLLATE NOCASE, role TEXT NOT NULL, cadence TEXT NOT NULL,
  primary_ref TEXT REFERENCES competitors ON DELETE SET NULL,
  secondary_ref TEXT REFERENCES competitors ON DELETE SET NULL,
  UNIQUE(avatar,name), CHECK(primary_ref IS NULL OR primary_ref IS NOT secondary_ref)
) STRICT;
CREATE TABLE shots (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars,
  scene INTEGER NOT NULL, label TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('photo','video')),
  step TEXT UNIQUE REFERENCES steps ON DELETE SET NULL,
  captured INTEGER NOT NULL DEFAULT 0, thumb TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', rights TEXT NOT NULL DEFAULT 'unknown'
) STRICT;
-- A checkbox in Mes tâches must also update the stored shot and the raw export.
CREATE TRIGGER shots_from_steps AFTER UPDATE OF done ON steps
WHEN NEW.done IS NOT OLD.done
BEGIN
  UPDATE shots SET captured=NEW.done WHERE step=NEW.id;
END;
CREATE TRIGGER shots_detach_rejected AFTER UPDATE OF status ON tasks
WHEN NEW.status='reject' AND NEW.planKey LIKE 'shoot/%'
BEGIN
  UPDATE shots SET step=NULL WHERE step IN (SELECT id FROM steps WHERE task=NEW.id);
END;
CREATE TABLE ideas (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars,
  channel TEXT REFERENCES channels, title TEXT NOT NULL, created TEXT NOT NULL,
  parent TEXT REFERENCES ideas, slot TEXT, fields TEXT NOT NULL CHECK(json_valid(fields)),
  UNIQUE(avatar,slot)
) STRICT;
CREATE TABLE editorial_plans (
  task TEXT PRIMARY KEY REFERENCES tasks ON DELETE CASCADE,
  idea TEXT NOT NULL REFERENCES ideas, brief TEXT NOT NULL CHECK(json_valid(brief))
) STRICT;
PRAGMA user_version=5;
