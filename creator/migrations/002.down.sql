DROP TABLE portraits;
DROP TABLE attachments;
DROP TABLE steps;
DROP INDEX tasks_run;
ALTER TABLE tasks DROP COLUMN run;
ALTER TABLE tasks DROP COLUMN progress;
ALTER TABLE tasks DROP COLUMN priority;
PRAGMA user_version=1;
