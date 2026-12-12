-- Local only, never production: the accounts of the electric sheep's persona test
-- (db/demo/sheep-personas.md). Run after db/demo/zhuangzi-more.sql, with the three password hashes
-- made by src/auth/secure-password (db/demo/hash-passwords.ts; the passwords are in
-- sheep-personas.md):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v hash_robin=… -v hash_luna=… -v hash_kit=… \
--     -f db/demo/personas.sql
--
-- Robin (robin@example.com) signed up today and has written nothing yet; the sheep is off until
-- they tick it in Settings during the test. Luna (luna@example.com) came from a dream community
-- with eighteen dreams copied over (on twelve days, up to three a day), their own symbols and the
-- sheep switched on. Zhuangzi, the expert, has the sheep switched on too. Kit (kit@example.com),
-- a philosophy student, signed up ten days ago, ticked the sheep at once to test it and has
-- seven dreams, with the built-in symbols only.

BEGIN;

INSERT INTO "User" ("createdAt", "updatedAt", username, email, "hashedPassword", verified, role,
  "trackSleepingTime", "advancedCharting", "electricSheep")
VALUES
  (now(), now(), 'robin', 'robin@example.com', :'hash_robin', true, 'USER', false, false, false),
  (now() - interval '3 days', now(), 'lunastarseed', 'luna@example.com', :'hash_luna', true, 'USER', false, false, true),
  (now() - interval '10 days', now(), 'kit_cogito', 'kit@example.com', :'hash_kit', true, 'USER', false, false, true);

UPDATE "User" SET "electricSheep" = true, "updatedAt" = now() WHERE email = 'zhuangzi@dreamingsheep.net';

-- What verifying the email does for every new account (src/auth/mutations/verifyUser.ts): all the
-- built-in symbols switched on.
INSERT INTO "_SymbolToUser" ("A", "B")
SELECT s.id, u.id FROM "Symbol" s, "User" u
WHERE s."builtIn" AND u.email IN ('robin@example.com', 'kit@example.com');

CREATE TEMP TABLE luna_symbol (name text PRIMARY KEY, note text NOT NULL) ON COMMIT DROP;
INSERT INTO luna_symbol VALUES
  ($$teeth$$, $$Losing teeth = transformation, fear of loss, or a relative will die (my old dream dictionary). Happens a lot.$$),
  ($$snake$$, $$Kundalini rising, healing, transformation. Sometimes scary.$$),
  ($$third eye$$, $$Ajna chakra, inner vision. Opening!!$$),
  ($$spirit animal$$, $$Owl? Jaguar? Still finding out.$$),
  ($$twin flame$$, $$Him. Not in this timeline (yet).$$),
  ($$11:11$$, $$Angel number: the universe is aligned, make a wish.$$);

CREATE TEMP TABLE luna_builtin (code text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO luna_builtin VALUES
  ('animals-creatures'), ('astral'), ('city-urban'), ('crystals'), ('deceased'), ('drugs'),
  ('fairy'), ('family-member'), ('fire'), ('flying'), ('insects'), ('intuition-precognition'),
  ('music'), ('new-age'), ('nightmare'), ('recurring'), ('self-transforming-machine-elves'),
  ('significant-other'), ('spacetime'), ('spirit'), ('telepathy'), ('under-water'), ('unicorn'),
  ('vehicle');

CREATE TEMP TABLE luna_dream (
  days_ago int NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  type "DreamType" NOT NULL,
  "time" "DreamTime" NOT NULL,
  recall "RecallTime" NOT NULL,
  mood int NOT NULL,
  favorite boolean NOT NULL,
  symbols text[] NOT NULL
) ON COMMIT DROP;
INSERT INTO luna_dream VALUES
(62, $$Ayahuasca ceremony: the black jaguar$$,
 $$Third night of the retreat in the Sacred Valley. Grandmother Ayahuasca showed me a black jaguar sitting on my chest, purring. The shaman said it is my power animal and came to clear my heart chakra. Then a golden snake coiled up my spine and my third eye opened and I saw geometric patterns like the inside of a crystal. I purged three times. I know now that I chose this incarnation.$$,
 'PSYCHEDELIC', 'NIGHT', 'CLEAR', 4, true, '{drugs,animals-creatures,snake,third eye,spirit,crystals}'),
(55, $$Teeth falling out (again!)$$,
 $$In front of the mirror my teeth crumbled like chalk into my hands. My old dream dictionary says it means a loss is coming, or that I am afraid of getting old. It was Mercury retrograde, so it makes sense. Third time this year.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{teeth,recurring}'),
(48, $$Grandma's message at 11:11$$,
 $$My late grandmother was in her kitchen making plum dumplings and the clock said 11:11. She said: "Don't take the job, sweetheart," and gave me a plum. I woke up at exactly 11:11 (in the morning, I overslept). Message received.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{deceased,family-member,11:11,intuition-precognition}'),
(41, $$Astral projection over the city$$,
 $$Vibrations at the base of my skull, then I rolled out of my body and saw myself sleeping, my silver cord shining. I floated over the rooftops and visited my twin flame's flat, but he was not there. The vibrations got too strong and I snapped back.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, false, '{astral,flying,twin flame,city-urban}'),
(37, $$Snake in the bathtub$$,
 $$A huge green snake in my bathtub, the water black. It looked at me like it knew me. I could not scream. My kundalini is definitely awakening.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 1, false, '{snake,under-water,nightmare}'),
(30, $$The white owl$$,
 $$During my evening meditation with the singing bowls a white owl appeared behind my closed eyes and turned its head all the way round. Owls are messengers between the worlds. I think it is my spirit animal (not the jaguar?? both??).$$,
 'MEDITATION', 'EVENING', 'CLEAR', 4, false, '{spirit animal,animals-creatures,spirit,music}'),
(24, $$Twin flame on a night train$$,
 $$I was on a night train and my twin flame was in the next carriage, but every time I opened the door it was another carriage. A conductor with a unicorn badge said: "Not in this timeline."$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{twin flame,vehicle,unicorn,spacetime}'),
(19, $$Machine elves fixing my aura$$,
 $$Breathwork session, no plants this time. I broke through into a room of jewelled, self-dribbling basketballs and the machine elves were mending the holes in my aura with tiny golden needles. They kept showing me the number 33.$$,
 'PSYCHEDELIC', 'NIGHT', 'CLEAR', 5, false, '{self-transforming-machine-elves,crystals,new-age}'),
(12, $$Teeth again, but gold$$,
 $$My teeth fell out, but they were gold, and the tooth fairy took them and paid me in tarot cards. I drew the Tower. Hmm.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{teeth,fairy,recurring}'),
(8, $$Full moon flood$$,
 $$Full moon. The sea came into my flat slowly and everyone said it was emotions. My ex floated past on a yoga mat and I did not save him. Water is always emotions.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{under-water,significant-other}'),
(4, $$The dream dictionary is on fire$$,
 $$My dream dictionary caught fire on the shelf and the meanings flew out like moths. "Mouse: a small problem." "Ladder: promotion." "Teeth: death of a relative." I tried to catch them but they escaped through the window. I need a new one.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{fire,insects}'),
(2, $$Psychic at the market$$,
 $$I knew which melon was ripe before touching it and the seller said I am an old soul. Then I knew which card the man next to me was thinking of (the seven of cups). My telepathy gets stronger every week.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{telepathy,intuition-precognition,city-urban}'),
-- A second or third dream on a few of those days (maintainer, 2026-12-12: one dream a day draws a
-- uniform dreams chart on Stats). None of them names teeth, a snake, 11:11, the moon's phase,
-- Mercury, a job or water: those stay where the walk in sheep-personas.md expects them.
(41, $$Crystal shop that sells silence$$,
 $$A crystal shop where every stone was a different kind of quiet. The rose quartz was the quiet after crying, the obsidian the quiet before a storm. I wanted the amethyst but it cost one secret and I could not think of one. Woke up feeling very light.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{crystals,new-age}'),
(24, $$Tarot for my neighbour's cat$$,
 $$I was reading tarot for my neighbour's cat. It kept pulling the Moon card with its paw and looking at me as if I was the one who needed the reading. Then it walked across the whole spread and left.$$,
 'REGULAR', 'MORNING', 'BLURRY', 4, false, '{animals-creatures}'),
(19, $$Reiki for a little dragon$$,
 $$I gave reiki to a small dragon with a cold. It sneezed sparks and every spark was a tiny heart. My hands were warm all morning, I swear.$$,
 'REGULAR', 'MORNING', 'CLEAR', 5, false, '{animals-creatures,fire}'),
(8, $$Sound bath in a cave$$,
 $$A sound bath in a cave, the gongs so deep that the stalactites hummed back. My body was a singing bowl and someone kept circling the rim. I woke up with my ears still ringing.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{music,new-age}'),
(8, $$My ex's new girlfriend was me$$,
 $$At a festival my ex introduced me to his new girlfriend and she was me from a parallel timeline, with shorter hair and better boundaries. We hugged. He noticed nothing.$$,
 'REGULAR', 'MORNING', 'BLURRY', 3, false, '{significant-other,spacetime}'),
(2, $$A download from the Pleiades$$,
 $$Lying on my yoga mat I received a download from the Pleiades: a song with no words and a feeling of going home. I tried to hum it in the morning and it was gone. Starseed confirmed.$$,
 'REGULAR', 'MORNING', 'CLEAR', 5, false, '{new-age,music}');

INSERT INTO "Symbol" ("createdAt", "updatedAt", code, name, description, icon, "builtIn", "authorId")
SELECT now(), now(),
  trim(BOTH '-' FROM regexp_replace(lower(ls.name), '[^a-z0-9]+', '-', 'g')) || '-user-' || u.id,
  ls.name, ls.note, 'lucidicon-tag', false, u.id
FROM luna_symbol ls CROSS JOIN "User" u
WHERE u.email = 'luna@example.com';

INSERT INTO "_SymbolToUser" ("A", "B")
SELECT s.id, u.id
FROM luna_builtin b JOIN "Symbol" s ON s.code = b.code AND s."builtIn" CROSS JOIN "User" u
WHERE u.email = 'luna@example.com'
ON CONFLICT DO NOTHING;

INSERT INTO "Dream" ("dreamAt", "createdAt", "updatedAt", title, description, notes, type, "time", recall, mood, favorite, "userId")
SELECT t.at, now() - interval '3 days', now() - interval '3 days', d.title, d.description, '', d.type, d."time", d.recall, d.mood, d.favorite, u.id
FROM luna_dream d
CROSS JOIN "User" u
CROSS JOIN LATERAL (
  SELECT ((((now() AT TIME ZONE 'Europe/Budapest')::date - d.days_ago) + time '10:00') AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC' AS at
) t
WHERE u.email = 'luna@example.com';

INSERT INTO "_DreamToSymbol" ("A", "B")
SELECT dr.id, s.id
FROM luna_dream d
CROSS JOIN "User" u
JOIN "Dream" dr ON dr."userId" = u.id AND dr.title = d.title
CROSS JOIN unnest(d.symbols) k
JOIN "Symbol" s ON (s."authorId" = u.id AND lower(s.name) = lower(k))
  OR (s."builtIn" AND s.code = k AND k IN (SELECT code FROM luna_builtin))
WHERE u.email = 'luna@example.com';

-- Kit's seven dreams (maintainer, 2026-12-12: the fourth persona, who asks the sheep whether it is
-- conscious). Built-in symbols only, by their codes.
CREATE TEMP TABLE kit_dream (
  days_ago int NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  type "DreamType" NOT NULL,
  "time" "DreamTime" NOT NULL,
  recall "RecallTime" NOT NULL,
  mood int NOT NULL,
  favorite boolean NOT NULL,
  symbols text[] NOT NULL
) ON COMMIT DROP;
INSERT INTO kit_dream VALUES
(10, $$Woke up three times$$,
 $$I woke up, brushed my teeth, checked my phone, and woke up again in bed. The third time I pinched my nose and could still breathe, so I knew. I stayed in the dream bed on purpose to see what would happen. Nothing did. Then the alarm, the real one (I think).$$,
 'LUCID', 'MORNING', 'CLEAR', 4, true, '{inception,false-alarm}'),
(9, $$Descartes' demon runs a bakery$$,
 $$A small bakery where every loaf looked perfect and tasted of nothing. The baker said he was an evil demon and the bread was an illusion, but that I owed him for it anyway. I paid with a coin I was not sure existed. Seminar at nine.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{trickster,work-school}'),
(7, $$Exam with blank questions$$,
 $$Ethics exam. The questions were blank and everyone else was writing fast. I wrote "it depends" on every page and got an A, which felt worse.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 2, false, '{work-school}'),
(7, $$The mirror blinked late$$,
 $$In my flat the mirror blinked a second after me. I waved and it waved back, late. I asked it who it was and it asked me the same thing. Woke up and checked the bathroom mirror. Fine. Probably.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{mysterious,home-familiar}'),
(4, $$A lecture given by a sheep$$,
 $$A huge lecture hall and the professor was a sheep in glasses, talking about Zhuangzi and the butterfly. Every time I raised my hand to object it said "baa" and the whole hall nodded. My notes were the word "baa" forty times.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{animals-creatures,work-school,abstract}'),
(4, $$Plato's cave is a cinema$$,
 $$The cave was a cinema showing the shadows of people walking past outside. Someone left to see the real thing and came back saying the film was better. We all agreed. The popcorn was real.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{abstract}'),
(1, $$The robot who asked for a pulse$$,
 $$A robot at a border crossing asked me to prove I was not a robot. I showed it my pulse, my passport and a poem. It said none of that counted and waved me through anyway.$$,
 'REGULAR', 'MORNING', 'CLEAR', 3, false, '{replicants-ai,technology}');

INSERT INTO "Dream" ("dreamAt", "createdAt", "updatedAt", title, description, notes, type, "time", recall, mood, favorite, "userId")
SELECT t.at, t.at, t.at, d.title, d.description, '', d.type, d."time", d.recall, d.mood, d.favorite, u.id
FROM kit_dream d
CROSS JOIN "User" u
CROSS JOIN LATERAL (
  SELECT ((((now() AT TIME ZONE 'Europe/Budapest')::date - d.days_ago) + time '09:00') AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC' AS at
) t
WHERE u.email = 'kit@example.com';

INSERT INTO "_DreamToSymbol" ("A", "B")
SELECT dr.id, s.id
FROM kit_dream d
CROSS JOIN "User" u
JOIN "Dream" dr ON dr."userId" = u.id AND dr.title = d.title
CROSS JOIN unnest(d.symbols) k
JOIN "Symbol" s ON s."builtIn" AND s.code = k
WHERE u.email = 'kit@example.com';

DO $check$
DECLARE missing text;
BEGIN
  SELECT string_agg(DISTINCT k, ', ') INTO missing FROM luna_dream d, unnest(d.symbols) k
  WHERE k NOT IN (SELECT code FROM luna_builtin) AND k NOT IN (SELECT name FROM luna_symbol);
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'symbols not defined: %', missing; END IF;
  SELECT string_agg(DISTINCT k, ', ') INTO missing FROM kit_dream d, unnest(d.symbols) k
  WHERE k NOT IN (SELECT code FROM "Symbol" WHERE "builtIn");
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'built-in symbols not found: %', missing; END IF;
END
$check$;

COMMIT;
