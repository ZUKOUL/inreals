CREATE TABLE board_cards (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars,
  source TEXT REFERENCES sources ON DELETE CASCADE,
  creative TEXT REFERENCES creatives ON DELETE SET NULL,
  title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', thumb TEXT NOT NULL DEFAULT '',
  x REAL NOT NULL, y REAL NOT NULL, cluster TEXT, label TEXT NOT NULL DEFAULT '',
  metrics TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metrics)),
  analysis TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(analysis)),
  UNIQUE(avatar, source), UNIQUE(avatar, creative)
) STRICT;
CREATE INDEX board_owner ON board_cards(avatar,cluster);
CREATE TABLE board_answers (
  job TEXT PRIMARY KEY, card TEXT NOT NULL REFERENCES board_cards ON DELETE CASCADE,
  kind TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL,
  created TEXT NOT NULL, idea TEXT REFERENCES ideas ON DELETE SET NULL
) STRICT;
CREATE INDEX board_context ON board_answers(card);
PRAGMA user_version=6;
