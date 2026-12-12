-- Local only, never production: right after `npm run db:seed` on an empty database, move what the
-- stock seed made (its dreams, users and symbols) back to production's days, so its last dream
-- falls on 2023-10-28 as it does there. Run it before db/demo/zhuangzi-more.sql, which counts its
-- own days back from today. The recipe is in db/demo/sheep-personas.md.
BEGIN;
CREATE TEMP TABLE shift ON COMMIT DROP AS
  SELECT ((now() AT TIME ZONE 'Europe/Budapest')::date - date '2023-10-29') * interval '1 day' AS by;
UPDATE "Dream" SET "dreamAt" = "dreamAt" - (SELECT by FROM shift), "createdAt" = "createdAt" - (SELECT by FROM shift), "updatedAt" = "updatedAt" - (SELECT by FROM shift);
UPDATE "User" SET "createdAt" = "createdAt" - (SELECT by FROM shift), "updatedAt" = "updatedAt" - (SELECT by FROM shift);
UPDATE "Symbol" SET "createdAt" = "createdAt" - (SELECT by FROM shift), "updatedAt" = "updatedAt" - (SELECT by FROM shift);
COMMIT;
SELECT "dreamAt"::date AS day, count(*) FROM "Dream" GROUP BY 1 ORDER BY 1;
