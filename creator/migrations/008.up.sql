CREATE TABLE capture_presets (
  code TEXT PRIMARY KEY, label TEXT NOT NULL, account TEXT NOT NULL, goal TEXT NOT NULL, format TEXT NOT NULL
) STRICT;
CREATE TABLE captures (
  id TEXT PRIMARY KEY, identity TEXT UNIQUE NOT NULL, url TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'saved' CHECK(state IN ('saved','ready','missing','unavailable','error')),
  attempts INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', checked TEXT
) STRICT;
CREATE TABLE capture_entries (
  stamp TEXT PRIMARY KEY, capture TEXT NOT NULL REFERENCES captures ON DELETE CASCADE,
  captured TEXT NOT NULL, original TEXT NOT NULL, initial TEXT NOT NULL, preset TEXT NOT NULL,
  account TEXT NOT NULL, goal TEXT NOT NULL, format TEXT NOT NULL, kind TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '', transcript TEXT NOT NULL DEFAULT '',
  edited TEXT
) STRICT;
CREATE TABLE capture_links (
  stamp TEXT NOT NULL REFERENCES capture_entries ON DELETE CASCADE,
  avatar TEXT NOT NULL REFERENCES avatars ON DELETE CASCADE,
  idea TEXT REFERENCES ideas ON DELETE SET NULL, board TEXT REFERENCES board_cards ON DELETE SET NULL,
  PRIMARY KEY(stamp,avatar)
) STRICT;
CREATE INDEX capture_history ON capture_entries(capture,captured DESC);
-- Keep the existing foreign keys and all user-authored material.
UPDATE avatars SET name='Jahseh' WHERE id='lio' AND lower(trim(name)) IN ('lio','jace');
UPDATE brand_log SET data=json_set(data,'$.style','Référence principale de Jahseh')
 WHERE competitor IN (SELECT id FROM competitors WHERE avatar='lio')
 AND json_extract(data,'$.style')='Référence principale de Lio';
PRAGMA user_version=8;
