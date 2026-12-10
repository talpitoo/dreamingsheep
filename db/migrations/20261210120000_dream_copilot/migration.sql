-- The electric sheep becomes a dream copilot (issue #49): what you type to it is sent, and nothing
-- it says is stored any more.

-- The opt-in is consent, and what it covers has changed: everyone ticks the box again, under the
-- new wording.
UPDATE "User" SET "electricSheep" = false;

-- Saved interpretations are deleted with their columns.
ALTER TABLE "Dream" DROP COLUMN "interpretation";
ALTER TABLE "Symbol" DROP COLUMN "interpretation";
