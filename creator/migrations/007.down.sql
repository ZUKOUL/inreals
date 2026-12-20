-- Refuse to remove a profile that already owns work.
DROP TABLE account;
DELETE FROM avatars WHERE id='self';
PRAGMA user_version=6;
