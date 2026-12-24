# db/ — schema, migrations, seeds

Prisma **3.13** (frozen — see root [CLAUDE.md](../CLAUDE.md) dependency policy) on
Postgres. Schema path is set in `package.json` (`"prisma": { "schema": "db/schema.prisma" }`).

## Models (schema.prisma)

- **User** — auth + settings flags live directly on the model
  (`trackSleepingTime Boolean @default(false)` is the pattern for opt-in
  feature flags). Relations: `dreams`, `ownSymbols` (authored) vs
  `relatedSymbols` (m2m: which predefined symbols the user has enabled),
  `sleepingTimes`, `tokens`, `sessions`, `otp`. Roles: `USER | ADMIN | DEMO`.
  `electricSheep Boolean @default(false)` is the opt-in (and 18+) consent flag for the
  electric sheep, the AI dream copilot. The `dream_copilot` migration switched it off for
  everyone once: what the consent covers had changed, so each person ticks it again.
- **Dream** — `dreamAt` (the date that matters for stats), `title`,
  `description`, `mood Int` (1–5), enums `type` (REGULAR/LUCID/…),
  `time` (NIGHT/MORNING/…), `recall` (BLURRY/N_A/CLEAR), `favorite`,
  m2m `symbols`. Cascade-deletes with the user. Nothing the electric sheep says is stored: the
  `interpretation Json?` column of v6.1 was dropped by the `dream_copilot` migration (issue #49).
  `Dream.notes` stays unused.
- **Symbol** — `builtIn` distinguishes predefined/system symbols from
  user-created ones (`authorId`). `code` is unique. Its `interpretation Json?` column was
  dropped together with the dreams'.
- **SleepingTime** — bedtime/wake-up per day (opt-in via `trackSleepingTime`); rows
  are night-anchored: day N's bedtime belongs to the night N→N+1 even when the
  clock value is after midnight (see docs/superpowers/specs/2026-08-09-sleep-night-anchoring-design.md).
- Session/Token/Otp — auth plumbing (owned session layer, `src/auth/session/`; the Session table kept its Blitz-era shape on purpose).
- **Deleting an account** removes every row that points at the user, in one transaction
  (`accountDeletion`, `src/users/accountDeletion.ts`). Only `Dream`, `Symbol.authorId`, `Otp` and
  the symbols switched on cascade in the schema; `Token` refuses the user's deletion while a row
  points at it, and `Session` and `SleepingTime` would only lose their `userId`, so those three
  are deleted by name. A new model with a foreign key to `User` needs `onDelete: Cascade` or a
  line there: `accountDeletion.test.ts` reads the schema and fails until it has one.

## Migration workflow

Local (dev):

```sh
# 1. edit db/schema.prisma
npm run migrate:dev -- --name <snake_case_name>   # generates db/migrations/<ts>_<name>/migration.sql
npm run db:seed                                        # if reseeding is needed
```

Commit the generated migration folder. Keep migrations **additive** where
possible (new columns with defaults) so deploys are zero-downtime and old code
keeps working during rollout.

## ⚠️ Production runbook (deploy.yml does NOT run migrations)

Production context (details in the maintainer's private devops cheatsheet):
Postgres runs **locally on the EC2 box** (db name `dreamingsheep`, user
`postgres`, local trust auth), app config lives in **`.env.local`**, and a weekly
`~/backup.sh` cron (Mondays) dumps the DB into `~/backup/`. The box runs its own
standalone copy of that script; [backup.sh](backup.sh) here is the **reference
copy** — so the logic is reviewable and survives the box, not so it deploys.
Nothing syncs the two: change one and `cp` it across by hand.

It keeps 90 days of dumps (`find -mtime +89 -delete`) to match what the privacy
policy promises, and only rotates once the new dump is verified complete — a
truncated dump plus blind rotation would wipe every healthy backup. Rotation was
commented out until 2026-09, so `~/backup/` had accumulated every dump since
2023; `-mtime` expires by AGE, never by count.

On the EC2 box, before deploying a release that contains a new migration:

```sh
~/backup.sh                        # 1. extra backup (or: pg_dump -U postgres dreamingsheep > backup/backup-dreamingsheep-manual.sql)
cd ~/dreamingsheep && git pull     # 2. get the committed migration files
npx prisma generate                # 3. refresh the client (`npm run build` starts with it too)
npm run migrate:deploy        # 4. apply pending migrations
# 5. then the usual build/restart (tag push → GitHub Action, or the dream* aliases)
```

- The electric sheep release (migration `20261205072113_electric_sheep`) is such a release, and the
  order is not optional: `getCurrentUser` selects `User.electricSheep`, so the new code on the old
  schema breaks every login; apply the migration first (the old code runs fine on the new columns).

- The dream copilot release (migration `20261210120000_dream_copilot`) is the **reverse order:
  deploy first, migrate after.** It drops `Dream.interpretation` and `Symbol.interpretation` and
  switches every opt-in off. The old code reads those columns on every dreams and symbols query,
  so migrating first breaks the running site; the new code does not know them, and runs fine
  while they are still there. Dropping is not additive: the saved interpretations are gone for
  good (they stay in the dumps of `~/backup/` until those expire). In this order, without a
  pause between the steps:

  ```sh
  ~/backup.sh                                                                     # 1. back up
  psql -U postgres dreamingsheep -c 'SELECT count(*) FROM "User" WHERE "electricSheep";'  # 1b. how many had it on
  psql -U postgres dreamingsheep -c 'UPDATE "User" SET "electricSheep" = false;'  # 2. untick everyone NOW
  # 3. bump the version, tag, push: the Action pulls, stops the old app, builds and restarts.
  psql -U postgres dreamingsheep -c 'UPDATE "User" SET "electricSheep" = false;'  # 3b. once more WHILE it builds
  #    (the site shows the maintenance page then). Wait for the Action to finish.
  cd ~/dreamingsheep && nvm use 22 && npm run migrate:deploy                      # 4. drop the columns
  ```

  Step 1b only counts: those are the accounts that find the sheep switched off after this
  release and have to tick the box again (the blog post does not say so any more: maintainer,
  2026-12-11). The same line after step 4 must answer 0, until someone ticks under the new
  wording.

  Step 2 comes first because the opt-in is consent and its wording changes with this release: a
  box ticked under the old wording (the buttons only) must not switch the chat box on for the
  minutes between the deploy and the migration. The old code is fine with it: it only sees the
  sheep switched off. Step 3b is the same line again, for the one gap step 2 leaves: until the
  Action stops it ("Killing processes..." in its log), the old app still takes a tick under the
  old wording, and the new app would go by it until step 4. While the build runs no app is up
  and nobody can tick, so unticked there, the new app starts with nobody opted in. (Missed, what
  is left is that gap alone: a tick in the minutes between step 2 and the old app's stop.) The
  migration unticks once more, so whoever ticks the box between steps 3 and 4 (under the new
  wording) finds it unticked again: keep that gap short. A Settings tab
  that was loaded before the deploy still shows the old wording: from step 3 on its tick is not
  taken (its request does not name the current `CONSENT_VERSION`, root `CLAUDE.md`).

  Step 4 is safe only on a **regenerated Prisma client**, which is why `npm run build` now
  starts with `prisma generate` (guarded by `src/core/buildScript.test.ts`): the client on the
  box was generated when the columns existed, selects them on every dream and symbol query, and
  would fail every one of those queries the moment they are dropped. Before step 4, look for
  "Generated Prisma Client" in the deploy's build output; if it is not there, run
  `npx prisma generate` and restart (`dream-restart`) first. The deploy workflow itself runs no
  generate, and `yarn install` only does when `@prisma/client` is installed anew.

- Use **`npm run migrate:deploy`**, not bare `npx prisma migrate deploy` —
  the npm scripts load `.env.local` via Node's `--env-file` (where `DATABASE_URL` lives); plain Prisma
  only reads `.env`.
- `migrate deploy` only applies already-committed migration files and is a no-op
  when nothing is pending — safe to run on every deploy.
- **Never** run `prisma migrate dev` against production.
- Rollback for additive columns: revert the app code; the extra column is
  harmless, no down-migration needed.
- If a schema change needs a one-off data backfill/reseed, the established
  pattern is a dedicated seed file run **once**:
  `npm run db:seed:after-schema` (never the default
  `npm run db:seed` on production — it would recreate demo users/dreams).

## Seeds

`db/seeds.ts` runs (in order): `seedSystemSymbols` → `seedDefaultUsers` →
`seedCustomSymbols` → `seedDefaultDreams` (all in `db/utils/`). Demo users:
`meh`, `zhuangzi` (the Butterfly Dream demo data seen in screenshots/dev login),
`dalecooper`. `seedAfterDbSchemaUpdate.ts` exists for one-off backfills after
schema changes.
