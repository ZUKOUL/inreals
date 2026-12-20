CREATE TABLE brand_log (
  competitor TEXT NOT NULL REFERENCES competitors ON DELETE CASCADE,
  observed TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
) STRICT;
CREATE INDEX brand_timeline ON brand_log(competitor,observed);
CREATE TABLE creatives (
  id TEXT PRIMARY KEY, avatar TEXT NOT NULL REFERENCES avatars,
  competitor TEXT REFERENCES competitors, source TEXT REFERENCES sources ON DELETE CASCADE,
  url TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('organic','ad')),
  title TEXT NOT NULL, thumb TEXT NOT NULL, created TEXT NOT NULL,
  details TEXT NOT NULL CHECK(json_valid(details)), UNIQUE(avatar,url,kind)
) STRICT;
CREATE TABLE readings (
  creative TEXT NOT NULL REFERENCES creatives ON DELETE CASCADE,
  observed TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
) STRICT;
CREATE INDEX creative_timeline ON readings(creative,observed);
CREATE TABLE destinations (
  competitor TEXT NOT NULL REFERENCES competitors ON DELETE CASCADE,
  observed TEXT NOT NULL, url TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
) STRICT;
CREATE INDEX destination_timeline ON destinations(competitor,url,observed);
PRAGMA user_version=4;
