-- An absent row inherits the capture objective. An empty goal explicitly returns the video to the inbox.
CREATE TABLE collection_goals (
  source TEXT PRIMARY KEY REFERENCES sources(id) ON DELETE CASCADE,
  goal TEXT NOT NULL CHECK (goal IN ('','Acquisition','Fidélisation','Identification','Expertise','Confiance','Conversion'))
) STRICT;
PRAGMA user_version=9;
