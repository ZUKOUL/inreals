-- The personal workspace shares the profile foreign keys but is not a managed AI avatar.
CREATE TABLE account (
  profile TEXT PRIMARY KEY CHECK(profile='self') REFERENCES avatars(id),
  handle TEXT NOT NULL DEFAULT '',
  seeded INTEGER NOT NULL DEFAULT 0
) STRICT;
INSERT INTO avatars VALUES ('self','Moi','Mon audience','Naturel et direct','Création de contenu','Utiliser uniquement mes informations vérifiées.','AI Success Academy',datetime('now'));
INSERT INTO account(profile) VALUES ('self');
PRAGMA user_version=7;
