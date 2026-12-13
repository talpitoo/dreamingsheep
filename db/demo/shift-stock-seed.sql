-- Local only, never production: right after `npm run db:seed` on an empty database, move what the
-- stock seed made (its dreams, users and symbols) back to production's days, so its last dream
-- falls on 2023-10-28 as it does there. Run it before db/demo/zhuangzi-more.sql, which counts its
-- own days back from today. The recipe is in db/demo/sheep-personas.md.
-- The days move on Budapest's clock: a timestamp is UTC, and a rebuild in winter (UTC+1) moves it
-- into October's summer time (UTC+2), so moving the UTC value by whole days would carry a dream
-- seeded between 23:00 and midnight over to the next day. back() moves the local time and turns it
-- into UTC again.
BEGIN;
CREATE TEMP TABLE shift ON COMMIT DROP AS
  SELECT ((now() AT TIME ZONE 'Europe/Budapest')::date - date '2023-10-29') * interval '1 day' AS by;
CREATE FUNCTION pg_temp.back(t timestamp) RETURNS timestamp LANGUAGE sql AS $$
  SELECT (((t AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Budapest') - (SELECT by FROM shift))
    AT TIME ZONE 'Europe/Budapest' AT TIME ZONE 'UTC'
$$;
UPDATE "Dream" SET "dreamAt" = pg_temp.back("dreamAt"), "createdAt" = pg_temp.back("createdAt"), "updatedAt" = pg_temp.back("updatedAt");
UPDATE "User" SET "createdAt" = pg_temp.back("createdAt"), "updatedAt" = pg_temp.back("updatedAt");
UPDATE "Symbol" SET "createdAt" = pg_temp.back("createdAt"), "updatedAt" = pg_temp.back("updatedAt");
COMMIT;
SELECT ("dreamAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Budapest')::date AS day, count(*) FROM "Dream" GROUP BY 1 ORDER BY 1;
