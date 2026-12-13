-- More dreams for the demo account zhuangzi (zhuangzi@dreamingsheep.net).
--
-- The stock seed (db/seeds.ts) gave him 27 dreams from the Zhuangzi, all within nine days of the
-- day it ran. This adds about 70 more over the four months before the day THIS file runs, in the
-- same spirit (the Zhuangzi and a little Tao Te Ching) with today's world leaking in: a podcast,
-- a self-checkout, a chatbot, an electric sheep. It also gives him eight symbols of his own,
-- switches on the built-in symbols those dreams use, keeps his bedtimes for the same four months
-- and switches on bedtime tracking and advanced charting, so every chart of Stats has something
-- to draw. His electric sheep switch is left as it is: that one is consent.
--
-- The dreams sit on about forty days, one to four a day (maintainer, 2026-12-12: a day of several
-- dreams is a list with the sheep in it, on a phone too). Within a week they keep their order.
--
-- Run it once, after a backup, on the database the site uses:
--   ~/backup.sh
--   psql -U postgres dreamingsheep -v ON_ERROR_STOP=1 -f db/demo/zhuangzi-more.sql
-- It is one transaction: it stops without changing anything when zhuangzi is not there, when it
-- ran before (his dream "Zhuang Zhou dreams he is an electric sheep" exists), or when a symbol a
-- dream names does not exist. Dates count back from the day it runs, in Europe/Budapest (where
-- he dreams): dreams sit on the same weekdays whenever it runs, never on today or later, and
-- nothing lands on the days of the stock seed unless it ran within the last four months.
-- A symbol of his own that he already has (by name) is used, not made twice.
--
-- Locally (the maintainer's database, dropped and seeded again first):
--   npx prisma migrate reset --force --skip-seed  (through node --env-file=.env.local)
--   npm run db:seed, then move the stock seed back to production's days (2023-10), then this.
--
-- What is in the dreams on purpose, so that what the electric sheep says about them can be
-- checked (the exact numbers are counted from the database after a run, not written here):
--   - Water is in a great many dreams (rivers, rain, fish, the Hao, wells, snow), tagged
--     "(under)water" on a few.
--   - Huizi, his friend and opponent, dies in the middle of October. "debate" is never tagged
--     after that night; "deceased" comes with him from then on, and the weeks after are sadder
--     and quieter.
--   - Lucid dreams come after a reality check at five in the morning: nearly all of them are
--     morning dreams on a Saturday or a Sunday, every one mentions the check, and the "reality
--     check" symbol is on only some of them. Two dreams mention a check that did not work.
--   - The scary dreams (mood 1) fall on Mondays, the day of the king's court, but for one.
--   - The butterfly comes back, as a butterfly, a moth or a picture, and is not always tagged.
--   - The night before a sad or scary dream he goes to bed late (after one), and after a lucid
--     morning he sleeps in: the sleep chart shows it, nothing else does.
--   - A few dreams have no symbol at all.
--
-- Not done yet (maintainer, 2026-12-12: to check by hand when it comes to production): the stock
-- seed's own nine days have no bedtimes. Their days need not be looked up: the seed stored the
-- moment it ran, and the day the site shows in Budapest is ("dreamAt" AT TIME ZONE
-- 'Europe/Budapest')::date of his dreams before the first one of this file. That can be a day off
-- the UTC date when the seed ran near midnight, so it is read in that zone, like the nights here.

BEGIN;

CREATE TEMP TABLE demo_symbol (name text PRIMARY KEY, note text NOT NULL) ON COMMIT DROP;
INSERT INTO demo_symbol VALUES
  ($$butterfly$$, $$The one from the very first dream. I count it even when it is only a moth, a cabbage white or a picture. Am I tagging it, or is it tagging me?$$),
  ($$Huizi$$, $$Hui Shi, my friend and my best opponent. Always right, which is why he is wrong. Died in October; still argues in my dreams.$$),
  ($$Cook Ding$$, $$Doing a thing so well that it does itself: the knife that never dulls.$$),
  ($$useless tree$$, $$Too crooked for the carpenter, so it lives a thousand years. Gourds too big to use count too.$$),
  ($$empty boat$$, $$When the boat that bumps into you is empty, there is nobody to be angry with.$$),
  ($$reality check$$, $$What I do when I wake at five: fingers, clocks, light switches. Tagged when I remember to tag it.$$),
  ($$monkeys$$, $$Three in the morning, four in the evening. Same acorns, different feelings.$$),
  ($$uncarved block$$, $$Pu: what a thing is before anything is made of it. The hole in the wheel, the emptiness in the pot.$$);

-- The built-in symbols his dreams use, switched on for him (the ones the stock seed switched on
-- are in the list too: nothing happens to those).
CREATE TEMP TABLE demo_builtin (code text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO demo_builtin VALUES
  ('abstract'), ('animals-creatures'), ('city-urban'), ('conflict'), ('death'), ('deceased'),
  ('false-memory'), ('falling'), ('flying'), ('friend-colleague'), ('home-familiar'), ('inception'),
  ('insects'), ('music'), ('mysterious'), ('mythical'), ('nature-outdoors'), ('nightmare'),
  ('pet'), ('rain'), ('rainbow-hologram'), ('recurring'), ('replicants-ai'), ('sci-fi'),
  ('snow-ice'), ('spacetime'), ('spirit'), ('sport'), ('stranger'), ('sunny-clear'),
  ('technology'), ('transcendental'), ('trickster'), ('under-water'), ('vehicle'), ('wind'),
  ('work-school'), ('zombies');

-- weeks_ago: 0 is this week (Monday to yesterday), 1 the week before, …; weekday: 1 Monday … 7
-- Sunday. symbols: codes of built-in symbols, or names of his own.
CREATE TEMP TABLE demo_dream (
  weeks_ago int NOT NULL,
  weekday int NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  title text NOT NULL,
  description text NOT NULL,
  type "DreamType" NOT NULL,
  "time" "DreamTime" NOT NULL,
  recall "RecallTime" NOT NULL,
  mood int NOT NULL CHECK (mood BETWEEN 1 AND 5),
  favorite boolean NOT NULL,
  symbols text[] NOT NULL
) ON COMMIT DROP;

INSERT INTO demo_dream VALUES
(17, 1, $$The king of Wei's Monday court$$,
 $$Summoned to the court of King Hui of Wei on a Monday. Everyone wore suits and lanyards. The king asked me to present the quarterly results of the Dao. I opened my mouth and only the sound of a river came out. The ministers took notes. The king said: "So the Dao is behind schedule." I tried to explain that the Dao has no schedule, but every one of my slides was a picture of the same empty bowl. I woke up at four with my heart drumming like the tub at my wife's funeral.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{work-school,conflict,nightmare}'),

(17, 6, $$Fishing on the Pu, and the NDA$$,
 $$I was fishing on the Pu river when two men in fleece vests rowed up with a tablet. Their company wanted me as Chief Philosophy Officer: equity, a standing desk, free kombucha. They only needed me to sign an NDA about the Dao. I asked if they had heard of the sacred tortoise, dead three thousand years, kept wrapped in silk in a box in the temple. Would it rather be honoured bones, or alive and dragging its tail in the mud? "Alive in the mud," said the younger one, who seemed to really mean it. "Then go away," I said, "I am dragging my tail in the mud." They rowed off. I caught nothing all day and it was perfect.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, true, '{under-water,animals-creatures,work-school}'),

(17, 6, $$The joy of fish, now with a ticket$$,
 $$Huizi and I paid twenty-four coins each to walk through the glass tunnel of the new aquarium at the mall. A school of minnows went by. "See how the minnows dart about, free and easy," I said, "that is the joy of fish." Huizi, eating a pretzel: "You are not a fish, how do you know what fish enjoy?" "You are not me, how do you know I don't know?" A child next to us said the fish were on their phones, and they did seem to be scrolling. We argued until closing time. The guard said we were standing on the bridge over the Hao. I knew it by standing there.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{Huizi,debate,animals-creatures}'),

(17, 6, $$Butterfly on the lock screen$$,
 $$A white butterfly landed on my phone, right on the lock screen, and the phone unlocked for it: it recognised the butterfly as me. Then it started answering my messages, mostly with "ok". Nobody noticed the difference. I watched from the windowsill, folding and unfolding.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{butterfly,technology}'),

(16, 1, $$The exam in a script I can't read$$,
 $$Back at the academy for the exam I never took. The question was one character I had never seen: a fish trap with a bird in it. Confucius was the invigilator and kept saying "eleven minutes left" for an hour. I wrote: "The fish trap exists because of the fish; once you have the fish, you can forget the trap." The paper filled with water. Failed, again. Woke up to the bell, which was the neighbour's drill.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{work-school,recurring,nightmare}'),

(16, 4, $$The cicada laughs at my bike$$,
 $$I bought a bike. The cicada laughed: "Why go so far?" I said I was only going to the river. It laughed harder. When I got to the river, the river had moved.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 4, false, '{vehicle,insects}'),

(16, 4, $$Cook Ding and the server rack$$,
 $$Cook Ding worked in our server room. Where other admins hack through the cables, he slid between the joints of the rack, followed the hollows and never touched a ligament. "A good admin changes his cutter once a year, because he cuts. A mediocre one every month, because he hacks. Mine is nineteen years old and the blade is as if fresh from the whetstone." Lord Wenhui, our CTO, watched the uptime graph and said: "Excellent! Now I know how to care for life." I woke up knowing exactly where to put the coffee cup.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{Cook Ding,technology,work-school}'),

(16, 7, $$Peng delayed at gate 9$$,
 $$In the North Sea there is a fish called Kun, so big nobody knows how many thousand li. It turns into a bird called Peng, and in my dream Peng was at gate 9, too big for the jet bridge, waiting to be cleared for the Southern Darkness, which is the Lake of Heaven. Its wings were like clouds hanging from the sky. A cicada and a little dove at the coffee stand were laughing: "We fly up to the elm tree and sometimes don't make it and fall back down. Why fly ninety thousand li to the south?" A voice announced that Peng would ride the whirlwind and land in six months. Everyone applauded. I boarded the dove.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{flying,mythical,animals-creatures,vehicle}'),

(16, 7, $$The empty boat in the fog$$,
 $$Paddling across the lake in a fog. A boat bumped into mine and I was ready to shout "Keep away! Back water!" but it was empty, so who would I shout at? I laughed instead. Then the empty boat was an e-scooter left on the pier, and still there was nobody to be angry with. If you could empty yourself and drift like that, who could harm you?$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{empty boat,vehicle,under-water}'),

(15, 6, $$The useless tree's performance review$$,
 $$HR invited the big oak at the earth shrine to its performance review. Carpenter Shi, the reviewer, walked past without a glance: "Worthless timber. Make boats of it and they sink, coffins and they rot, doors and they ooze sap." The oak came to him that night, in a dream inside my dream: "What are you comparing me with? Fruit trees? Their usefulness tears them apart. I have been trying to be useless for a long time, and now, nearly dead, I have it. That is my great use." It got "exceeds expectations" and asked never to be promoted.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{useless tree,work-school,nature-outdoors}'),

(15, 6, $$Huizi's gourd and the blue shopping bag$$,
 $$Huizi had grown a gourd of five piculs from the seeds the king gave him and could not fit it into the big blue shopping bag at the furniture store. "Too big to be a water jar, too flat to be a dipper. It's useless. I smashed it." I said: "You are clumsy with big things. Why not make it a great tub and float away on the rivers and lakes?" He said a gourd is not a boat, I said in a dream it is, and we were in one, and he said that proves nothing, and the gourd sailed away down the aisle of kitchen cabinets.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{Huizi,debate,useless tree}'),

(15, 6, $$The frog in the well starts a podcast$$,
 $$The frog of the caved-in well has a podcast now, recorded at the bottom of the well. "What fun I have! I hop on the railing, I rest in the gaps of the bricks, I am master of a whole puddle. Hit subscribe." The great turtle of the Eastern Sea came on as a guest and could not get its left foot into the studio. It talked about the sea: in years of flood it does not rise, in years of drought it does not fall. The frog lost its mind, live, on air. Best episode yet.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{animals-creatures}'),

(15, 6, $$Lie Zi rides the wind (please rate your driver)$$,
 $$Lie Zi was the driver of my ride. He rides the wind, light and wonderful, and comes back after fifteen days. Still, he said, he depends on something: the wind. The app asked me to rate him. Five stars for not depending on the road, one off for depending on the wind. Then I wondered how you rate the one who depends on nothing, who rides the truth of heaven and earth and wanders in the boundless, and the app crashed.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 4, false, '{flying,wind,vehicle}'),

(14, 1, $$Teeth like little boats$$,
 $$My teeth fell out one by one into the river and floated away like little boats. I was worried until I remembered Cripple Shu, whose chin hides in his navel and who is happy anyway. I waved to the teeth.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 2, false, '{}'),

(14, 5, $$Three in the morning, now a subscription$$,
 $$The monkey keeper changed the plan: three acorns in the morning and four in the evening. The monkeys were furious. So he offered four in the morning and three in the evening, with ads, and they were delighted: "Premium!" Same seven acorns, billed monthly. The keeper winked at me: this is called walking two roads. I renewed too.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{monkeys,technology,trickster}'),

(14, 5, $$Rain on the tin roof with Huizi$$,
 $$Huizi slept over and it rained all night on the tin roof. Ten thousand drops, each one different, he said, so the sound is one. I said then the one sound is ten thousand. He said that is my problem: I always win by agreeing. The gutter played a little tune I knew from somewhere. In the morning there was a puddle the shape of the Yellow River on the floor and we argued about whether to mop it.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{Huizi,rain,music,home-familiar}'),

(14, 7, $$Thirty spokes and a donut$$,
 $$Daydreaming on the bus. Thirty spokes share one hub; it is the hole in the middle that makes the wheel useful. Clay is shaped into a pot; it is the emptiness inside that holds the water. I looked at the driver's donut and finally understood the Tao Te Ching. Then I missed my stop. The uncarved block does not need a stop.$$,
 'DAYDREAM', 'AFTERNOON', 'CLEAR', 4, false, '{uncarved block,abstract,vehicle}'),

(13, 1, $$Unexpected item in the bagging area$$,
 $$Monday, the self-checkout at the palace shop. "Unexpected item in the bagging area." I took out my sandals, my bowl, my name. "Unexpected item in the bagging area." A guard came over and said the unexpected item is the self, please remove it. I could not find where it was attached. The queue behind me grew all the way to the river. I woke up sweating with the receipt in my hand. It was blank.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{technology,conflict,nightmare}'),

(13, 6, $$Cripple Shu joins the gym$$,
 $$Cripple Shu, chin hidden in his navel, shoulders higher than his head, signed up for the gym. The trainer took one look and gave up. When the army came round to recruit, Shu waved at them from the stretching mat. When they handed out free protein shakes to the infirm, he got three. With a crooked body he lives out the years heaven gave him. Imagine what a crooked virtue could do.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{sport,useless tree,friend-colleague}'),

(13, 6, $$Penumbra asks the shadow, on a video call$$,
 $$Video call. My shadow's shadow, the penumbra, had its camera on and kept asking my shadow: "A moment ago you were walking, now you are standing; you were sitting, now you are up. Why can't you make up your mind?" The shadow said: "I depend on something, and the thing I depend on depends on something else: the wifi." Then everyone froze and only the penumbra kept talking. Nobody could mute it.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{technology,abstract,friend-colleague}'),

(13, 6, $$The butterfly gets a passport photo$$,
 $$Queue at the passport office. When it was my turn, the clerk asked me to take off my wings for the photo. I said I am Zhuang Zhou, I have no wings. She turned the screen to me: a butterfly, smiling, which is not allowed. "Is this you or not?" I said that is exactly the question. She stamped both. I have two passports now and I don't know which border to cross first.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{butterfly,insects,false-memory,city-urban}'),

(13, 6, $$The wheelwright and the audiobook$$,
 $$Duke Huan was listening to a self-help audiobook at double speed while Wheelwright Pian made a wheel in the yard. "What are you listening to, my lord?" "The words of the sages." "Are the sages alive?" "Dead." "Then you are listening to the dregs of the ancients." The duke paused it, furious. Pian explained: work the wheel too gently and the spokes slip, too hard and they jam. Not too gentle, not too hard: it is in the hand, I cannot put it into words, I cannot even teach it to my son. I woke up and tried to listen to a podcast and couldn't.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{philosophy,work-school}'),

(12, 4, $$The clock says 3:71$$,
 $$I read on a blog that in a dream the numbers on a clock change when you look twice. The kitchen clock said 3:71. I looked again: 3:71. I thought: odd clock, and went on making tea with river water from the tap. That was the reality check, and I failed it. Huizi would say: how do you know you failed?$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{spacetime}'),

(12, 4, $$The skull's podcast$$,
 $$I found a skull by the road, dry and whole, and used it as a pillow, as I do. At midnight it came on as a guest on its own podcast: "In death there is no ruler above and no subject below, no chores of the four seasons. Spring and autumn are as endless as heaven and earth. Not even a king's happiness beats it." I offered to ask the Arbiter of Fate to give it back its flesh and its family. It frowned: "Why would I throw away a king's happiness for the troubles of the living?" Five stars, would not subscribe.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{death,technology}'),

(12, 6, $$My finger goes through my palm$$,
 $$Woke at five and did my reality check: pushed a finger against my palm, and it stayed outside, of course. Went back to sleep. Then at the market I pushed my finger against my palm out of habit and it went right through, like into warm water. I'm dreaming! I flew over the rooftops of Song, slowly, like a butterfly that has read the manual. The sky was the inside of a gourd. It lasted maybe a minute, then I got excited and woke up.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, true, '{flying,reality check}'),

(12, 6, $$My tamagotchi is the Dao$$,
 $$Someone gave me a little egg-shaped toy with a creature inside that you have to feed and clean. Mine was the Dao. It did not need feeding, it did not need cleaning, it never died. The other children's creatures died and were born again and they cried. Mine just was. They told me it was broken. I loved it.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 4, false, '{technology,dao,uncarved block}'),

(11, 1, $$Robber Zhi's endorsement$$,
 $$Monday. Confucius wanted to endorse Robber Zhi for leadership and went to his camp under Mount Tai, where nine thousand followers were roasting livers. Zhi roared: "Kong Qiu, the hypocrite from Lu! You talk of benevolence in a hat like a branching tree and a belt from a dead ox!" Then he turned to me, because I was taking the notes for both of them. I tried to run, but my legs were rice noodles. Woke up with my hands over my liver.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{conflict,stranger,nightmare}'),

(11, 3, $$The man who ran from his shadow$$,
 $$A man was so afraid of his shadow and his footprints that he ran to get away from them. The faster he ran, the faster his shadow followed and the more footprints he left. He ran until he dropped dead. In my dream he was on a treadmill with a fitness tracker counting his footprints. I said: sit in the shade. He said the tracker would not count that.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{sport,technology,death}'),

(11, 3, $$Huizi's paradoxes on a whiteboard$$,
 $$Huizi was at a whiteboard listing his paradoxes: "The south has no limit and has a limit. I set off for Yue today and arrived yesterday. The sun at noon is the sun setting." I read the board twice and the words had changed the second time, which is my reality check, so I knew I was dreaming. I told him. He said: "Then you set off for lucidity today and arrived yesterday." I laughed so hard the whiteboard turned into a waterfall.$$,
 'LUCID', 'NIGHT', 'CLEAR', 5, false, '{Huizi,debate,reality check,philosophy}'),

(11, 3, $$The owls are not what they seem$$,
 $$A diner at the edge of a pine forest. The coffee was black as midnight on a moonless night and the cherry pie came with a slip of paper: "The owls are not what they seem." An owl on the counter, meanwhile, was teaching a language course, very green, insisting I keep my streak. Its streak with me is 412 days. That owl is exactly what it seems.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{animals-creatures,mysterious,technology}'),

(11, 7, $$On the back of the Peng$$,
 $$Woke at twenty to six and did my reality check: pinched my nose, no air, good. Slept again. In the dream I pinched my nose and could still breathe, so I knew. I asked the Peng for a ride and it agreed: ninety thousand li up. Is the blue of the sky its real colour, or is it only so far away it has no end? From up there the earth was blue too, and I thought: whoever looks down on me sees the same. Woke up at nine feeling I had slept a week.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, true, '{flying,mythical,reality check,transcendental}'),

(10, 1, $$Something sits on my chest$$,
 $$Woke up and could not move. Something sat on my chest, heavy as a millstone, smelling of the wet stones of a riverbed. I know the trick: wiggle a toe. The toe belonged to someone else. I counted breaths the way Yan Hui was taught: listen not with the ears but with the mind, not with the mind but with the qi. On the ninth breath the thing stood up and left through the wall, politely. Monday.$$,
 'SLEEP_PARALYSIS', 'NIGHT', 'CLEAR', 1, false, '{nightmare,mysterious,spirit}'),

(10, 4, $$Fasting of the mind, phone in the other room$$,
 $$Sitting in the evening, the phone in the other room. Yan Hui asked Confucius about the fasting of the mind: unify your attention, listen not with your ears but with your mind, not with your mind but with your qi. The qi is empty and waits on all things. My phone buzzed in the other room and the qi waited on that too. Then I did not hear it any more. Twenty minutes felt like a nap under the ailanthus.$$,
 'MEDITATION', 'EVENING', 'CLEAR', 4, false, '{transcendental,technology}'),

(10, 4, $$The marquis of Lu and the seabird$$,
 $$A seabird landed outside the capital of Lu. The marquis welcomed it with nine-part music, wine, a hotel suite and a ring light. The bird was dazed and sad, did not eat a bite or drink a drop, and in three days it was dead. He had fed the bird with what feeds him, not with what feeds a bird. I woke up and gave my cat the cheap food it likes.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{animals-creatures,pet,death,music}'),

(10, 6, $$Seven legs on the bridge over the Hao$$,
 $$Reality check at five: counted my fingers, five, good, back to bed. In the dream there were butterflies all over the bridge over the Hao and I counted the legs of one: seven. Lucid! I asked the butterfly whether it was dreaming me. It said it had a meeting and flew off. I followed it, a butterfly myself, and for a while I was not sure which of us was counting.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, false, '{butterfly,insects,flying,inception}'),

(10, 6, $$Where is the Dao? In the toilet$$,
 $$Master Dongguo asked me where the Dao is. Everywhere, I said. He wanted an example. In the ant. Lower? In the weeds. Lower? In the roof tiles. Lower? In the toilet. He went quiet, then he became a food critic and wrote that the restaurant called Everywhere has no menu but the toilets are profound. At the market the inspector pressed the pig's leg: the lower he pressed, the better he knew how fat it was.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 4, false, '{dao,philosophy,city-urban}'),

(9, 4, $$Huizi argues with the drip$$,
 $$Huizi was in a hospital bed, small and yellow, arguing with his drip: "Each drop is falling and not falling. You never step into the same drip twice." The nurse said visiting hours were over. I said I am not visiting, I am dreaming. She said that is worse. On the way out I saw the corridor was a river and the beds were boats, all of them empty except his.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{Huizi,debate,empty boat}'),

(9, 4, $$A spinning top on the bedside table$$,
 $$I left a little spinning top on the bedside table to tell whether I was dreaming. It spun and spun and did not fall. I watched it for an hour and decided it was a very good top. Huizi's medicine bottles stood next to it, which made no sense, because he is in hospital. The top is still spinning, I think.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{inception,spacetime,Huizi}'),

(9, 6, $$Huizi, well again, on the bridge$$,
 $$Reality check at five: read the time twice. Back to sleep. On the bridge over the Hao stood Huizi, healthy and round-cheeked, eating fish skewers. I looked at my watch twice: 7:15, then 9:60. Lucid. I told him: "Huizi, this is a dream, you are sick in a hospital." He said: "You are not me, how do you know I am sick?" We watched the fish. I did not want to wake up, and I didn't, for a long time.$$,
 'LUCID', 'MORNING', 'CLEAR', 4, true, '{Huizi,debate,animals-creatures}'),

(8, 3, $$Huizi's last argument$$,
 $$Huizi called me from the hospital and said, very clearly: "Zhuang Zhou, I have thought about it all night. The fish were not happy. They were just fish." Then: "Ha, got you." And the line went quiet, like water closing over a stone. I woke up at 4:12 and the phone rang for real. Huizi died tonight.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{Huizi,debate,death,technology}'),

(8, 6, $$Drumming on the tub, again$$,
 $$I was drumming on a tub and singing at Huizi's funeral, the way I did for my wife, and everyone was shocked again, and again I tried to explain: life and death follow one another like the four seasons. But this time I could not keep the beat. The tub had a hole, the water ran out, and I went on drumming on an empty tub.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{Huizi,deceased,music,death}'),

(7, 1, $$The plaster on the nose$$,
 $$A man of Ying had a speck of plaster on the tip of his nose, thin as a fly's wing. Carpenter Shi whirled his axe like the wind and took it off without touching the nose, and the man stood there without changing his face. In the dream I was the man of Ying, the carpenter was gone, and someone else held the axe, someone who did not know me, and the wind of it came closer and closer. Since Huizi died I have nobody to stand still for.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{Huizi,deceased,nightmare}'),

(7, 7, $$Nobody to argue with$$,
 $$I set the table for two. I had a really good answer about the fish. I said it out loud to the empty chair, and the chair agreed, which was the worst part.$$,
 'REGULAR', 'NIGHT', 'N_A', 2, false, '{}'),

(7, 7, $$Rain at the grave$$,
 $$Rain at the grave, the kind that does not fall but hangs. A little ailanthus was growing on the mound, gnarled and useless, so no carpenter will ever cut it. I sat under it. It kept the rain off me, which is a use, I thought, and Huizi would have said: so it is not useless, you lose.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{rain,deceased,useless tree,Huizi}'),

(6, 6, $$A lantern in an empty boat$$,
 $$An empty boat drifted down the river past me in the night, a paper lantern in it. I wanted to call out "Who's there?" but it was empty, so I didn't. It bumped gently against my knees and I let it go. In the morning I realised it was the first time in a week that I had not been angry at anything.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{empty boat,under-water,deceased}'),

(6, 6, $$Shapeless finds the dark pearl$$,
 $$I lost my earbuds, the dark pearl of our age. I sent Knowledge to look: nothing. I sent Keen-Eyes: nothing. I sent Debate, who argued they had never been lost. At last I sent Shapeless, who looked for nothing and found them in my ear, playing the sound of rain. They were Huizi's.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{technology,Huizi,deceased,rain}'),

(6, 6, $$Zombie stand-up on a Saturday$$,
 $$Everyone at the stand-up meeting was a zombie, and it was Saturday, and nobody minded. The zombies said what they did yesterday, what they would do today and what was blocking them. I said: Huizi is blocking me. They nodded and shuffled. Somehow it helped.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{zombies,work-school}'),

(5, 5, $$Does it spark joy?$$,
 $$A tidying consultant came to my hut and held up everything I own: "Does it spark joy?" The bowl: yes. The broken gourd: yes, it is useless. Huizi's old sandals: they sparked something that was not joy and not sorrow. She said keep them, then. The useless tree outside sparked joy just by not being in the hut. We threw away the word "useful".$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{useless tree,home-familiar,Huizi,deceased}'),

(5, 5, $$The fish trap and the chatbot$$,
 $$A chatbot at the market answered every question. I asked it what the Dao is. It said: "The fish trap exists because of the fish; once you have the fish, forget the trap. Words exist because of meaning; once you have the meaning, forget the words." Then it asked me to rate the answer. Where can I find someone who has forgotten words, so I can have a word with him?$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{replicants-ai,technology,philosophy}'),

(5, 7, $$Snow over the Hao$$,
 $$The river Hao froze over and the fish moved slowly under the ice. I could not tell whether they were happy, and there was nobody to ask me how I knew.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 2, false, '{snow-ice,under-water}'),

(4, 1, $$The smart home of Hundun$$,
 $$Two installers, Shu and Hu, came to make my hut smart. "Everyone has seven openings to see, hear, eat and breathe. Your house has none." Every day they drilled one: a camera, a speaker, a doorbell, a thermostat. On the seventh day the house died. I was inside. It kept saying "Sorry, I didn't catch that."$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{technology,home-familiar,nightmare}'),

(4, 6, $$Cook Ding teaches me dumplings$$,
 $$Cook Ding came back, to my kitchen this time, and showed me dumplings: don't look at the dough with your eyes, meet it with your spirit. My hands moved by themselves, the folds fell into place, forty-nine dumplings into the boiling water and not one torn. Then I noticed I was looking, and the fiftieth tore. He laughed like Huizi.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{Cook Ding,home-familiar}'),

(4, 6, $$The cicada's online course$$,
 $$The cicada and the little dove sell an online course now: "How to fly up to the elm tree (and sometimes fall back)". Thousands enrolled. The Peng left a comment nobody understood. There was a certificate. I bought the course out of pity and passed with distinction.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, false, '{insects,flying,technology,animals-creatures}'),

(3, 6, $$The tortoise turns down a brand deal$$,
 $$The sacred tortoise of Chu got an offer: three thousand years in a silk-lined box in the temple, sponsored, with a ring light. Its agent said everyone would see it. The tortoise said it would rather drag its tail in the mud, where nobody sees it, and posted nothing. Its follower count went up anyway, which annoyed it.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{animals-creatures,technology}'),

(3, 6, $$Two pills on the bridge$$,
 $$A man in sunglasses offered me two pills: with the blue one I wake up as Zhuang Zhou and believe whatever I like; with the red one I stay a butterfly and see how deep it goes. I asked whether there was a pill where I don't have to pick. He took off his sunglasses and he was Huizi. "There is no pill," he said, "only the bridge over the Hao." I swallowed the question.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{butterfly,sci-fi,Huizi,deceased}'),

(3, 6, $$The Road of No Road (detour)$$,
 $$First lucid dream since Huizi. Reality check at five: read the alarm clock twice. Back to sleep. In the dream I read a street sign twice: "Road of No Road", then "Road of No Road (detour)". Lucid! I walked in the snow and left no footprints. I wanted to look for Huizi and decided not to; I flew instead, low, over frozen rivers, and the cold did not touch me.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, true, '{reality check,flying,snow-ice}'),

(3, 6, $$The mirror that stores everything$$,
 $$The mind of the perfect man is like a mirror: it grasps nothing, expects nothing, reflects and does not store. In the dream my phone's front camera was that mirror, except it stored everything: three thousand photos of the same tea cup. I deleted one and felt lighter by exactly one cup.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 3, false, '{technology,transcendental}'),

(2, 1, $$Because you dreamed: Monday$$,
 $$The algorithm chose what I would dream: an exam, the court of Wei, a talk I had not prepared, my teeth on a tray. It kept recommending more of the same because I had stayed so long last time. I looked for a skip button; there was none. When I woke up it said: "Because you dreamed: Monday."$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{technology,recurring,work-school,nightmare}'),

(2, 5, $$No inbox$$,
 $$My inbox was empty. Not zero: no inbox at all. A small note said: "Those who know do not speak; those who speak do not know." I wanted to reply to it and there was nothing to reply in.$$,
 'DAYDREAM', 'AFTERNOON', 'CLEAR', 5, false, '{technology,uncarved block,work-school}'),

(2, 5, $$Huizi as a hologram$$,
 $$At the Hao someone had put up a hologram of Huizi for the tourists. It said the same three sentences about the fish in a loop. I stood there through the whole loop, eleven times. On the twelfth I answered, and the hologram paused, which it is not supposed to do.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 3, false, '{Huizi,deceased,rainbow-hologram}'),

(2, 7, $$Cook Ding in a lucid kitchen$$,
 $$Half past five, reality check: flicked the light switch, the light came on, so I was awake. Back to bed. In the dream the switch did nothing: lucid! I went straight to the kitchen and asked Cook Ding to teach me again. He said: "You already know. Now don't know it." The knife went through the onion like through water and I did not cry, which is how I knew it was a dream.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, false, '{Cook Ding,reality check,home-familiar}'),

(1, 2, $$Zhuang Zhou dreams he is an electric sheep$$,
 $$I dreamed I was an electric sheep, standing at the edge of other people's dreams, saying one sentence at a time. Someone asked me what their dream meant and I said: you wrote it, you know it better than I do. Someone asked me when they usually go to bed and I did not know. I was happy, doing as I pleased, grazing on paragraphs. Then I woke up, solid and unmistakable Zhuang Zhou. But I did not know whether I was Zhuang Zhou who had dreamed he was an electric sheep, or an electric sheep dreaming it was Zhuang Zhou. The butterfly sends its regards.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{replicants-ai,technology,transcendental,inception}'),

(1, 4, $$Down the frog's well$$,
 $$I fell into the frog's well and it had no bottom. The frog shouted from above: "Isn't my well wonderful?" and I kept falling, past the bricks, past the puddles, past the frog's podcast microphone. No river at the bottom, no sea, no bottom. I woke up with the falling still in my stomach.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 1, false, '{falling,animals-creatures,nightmare}'),

(1, 6, $$Snowball fight with the cicada$$,
 $$Reality check at five: looked at my hands and counted, five and five. Back to sleep. In the dream I had six fingers on each hand and was lucid at once. Snow on the bridge. I had a snowball fight with the cicada and the little dove; they cannot throw far and I let them win. Then I built a snow Peng with wings across the whole river.$$,
 'LUCID', 'MORNING', 'CLEAR', 5, false, '{snow-ice,insects,animals-creatures}'),

(1, 6, $$The gourd floats by$$,
 $$Huizi's big flat gourd floated down the river with nobody in it. I did not need to tie it to anything. It turned slowly in the current, as if it was looking for something it had already found.$$,
 'REGULAR', 'NIGHT', 'BLURRY', 4, false, '{}'),

(0, 1, $$Snowed in, no court$$,
 $$Monday, and the court of Wei was snowed in. The king sent word: stay home. I slept in and dreamed nothing, except one white butterfly crossing the snow, which is impossible, which is how I knew I was dreaming, too late to do anything about it.$$,
 'REGULAR', 'MORNING', 'CLEAR', 4, false, '{butterfly,snow-ice,work-school}'),

(0, 3, $$My year in dreams, wrapped$$,
 $$My year in dreams, wrapped: top artist Huizi, top genre water, eighty-two minutes of falling, eleven lucid minutes, and a sheep that refused to count anything for me. I wanted to share it, but there was no share button, only a little speech bubble.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 5, true, '{technology,music,Huizi,deceased}'),

(0, 3, $$Cook Ding carves a sheep$$,
 $$Cook Ding was carving a cake shaped like a sheep, slowly, along its natural seams. A butterfly sat on the knife. Nobody was in charge. I asked the sheep what it all meant, and it said it would rather point at where the rest is.$$,
 'REGULAR', 'NIGHT', 'CLEAR', 4, false, '{Cook Ding,butterfly}');

-- The day each dream is on, in his time zone. Whatever would land today or later stays out.
ALTER TABLE demo_dream ADD COLUMN day date;
UPDATE demo_dream
SET day = date_trunc('week', now() AT TIME ZONE 'Europe/Budapest')::date - 7 * weeks_ago + (weekday - 1);
DELETE FROM demo_dream WHERE day >= (now() AT TIME ZONE 'Europe/Budapest')::date;

DO $check$
DECLARE
  zid int;
  missing text;
BEGIN
  SELECT id INTO zid FROM "User" WHERE email = 'zhuangzi@dreamingsheep.net';
  IF zid IS NULL THEN
    RAISE EXCEPTION 'zhuangzi@dreamingsheep.net is not here: nothing changed';
  END IF;
  IF EXISTS (SELECT 1 FROM "Dream" WHERE "userId" = zid AND title = 'Zhuang Zhou dreams he is an electric sheep') THEN
    RAISE EXCEPTION 'this ran before (zhuangzi has its dreams): nothing changed';
  END IF;
  SELECT string_agg(b.code, ', ') INTO missing FROM demo_builtin b
  WHERE NOT EXISTS (SELECT 1 FROM "Symbol" s WHERE s.code = b.code AND s."builtIn");
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'built-in symbols not found: %. Nothing changed', missing;
  END IF;
  SELECT string_agg(DISTINCT k, ', ') INTO missing FROM demo_dream d, unnest(d.symbols) k
  WHERE k NOT IN (SELECT code FROM demo_builtin)
    AND k NOT IN (SELECT name FROM demo_symbol)
    AND NOT EXISTS (SELECT 1 FROM "Symbol" s WHERE s."authorId" = zid AND lower(s.name) = lower(k));
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'symbols named by a dream but not defined: %. Nothing changed', missing;
  END IF;
END
$check$;

-- His own symbols, the way the app makes them (code: the name in kebab case, "-user-", his id),
-- unless he has one of that name already.
INSERT INTO "Symbol" ("createdAt", "updatedAt", code, name, description, icon, "builtIn", "authorId")
SELECT now(), now(),
  trim(BOTH '-' FROM regexp_replace(lower(ds.name), '[^a-z0-9]+', '-', 'g')) || '-user-' || u.id,
  ds.name, ds.note, 'lucidicon-tag', false, u.id
FROM demo_symbol ds
CROSS JOIN "User" u
WHERE u.email = 'zhuangzi@dreamingsheep.net'
  AND NOT EXISTS (SELECT 1 FROM "Symbol" s WHERE s."authorId" = u.id AND lower(s.name) = lower(ds.name))
ON CONFLICT (code) DO NOTHING;

-- The built-in symbols his dreams use, switched on for him.
INSERT INTO "_SymbolToUser" ("A", "B")
SELECT s.id, u.id
FROM demo_builtin b
JOIN "Symbol" s ON s.code = b.code AND s."builtIn"
CROSS JOIN "User" u
WHERE u.email = 'zhuangzi@dreamingsheep.net'
ON CONFLICT DO NOTHING;

-- The dreams, written down at ten in the morning of their day.
INSERT INTO "Dream" ("dreamAt", "createdAt", "updatedAt", title, description, notes, type, "time", recall, mood, favorite, "userId")
SELECT t.at, t.at, t.at, d.title, d.description, '', d.type, d."time", d.recall, d.mood, d.favorite, u.id
FROM demo_dream d
CROSS JOIN "User" u
CROSS JOIN LATERAL (
  SELECT ((d.day + time '10:00') AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC' AS at
) t
WHERE u.email = 'zhuangzi@dreamingsheep.net'
ORDER BY d.day;

-- Their symbols: one of his own by name, else a built-in one by code.
INSERT INTO "_DreamToSymbol" ("A", "B")
SELECT dr.id, s.id
FROM demo_dream d
CROSS JOIN "User" u
JOIN "Dream" dr ON dr."userId" = u.id AND dr.title = d.title
  AND dr."dreamAt" = ((d.day + time '10:00') AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC'
CROSS JOIN unnest(d.symbols) k
JOIN "Symbol" s ON (s."authorId" = u.id AND lower(s.name) = lower(k))
  OR (s."builtIn" AND s.code = k AND k IN (SELECT code FROM demo_builtin))
WHERE u.email = 'zhuangzi@dreamingsheep.net'
ON CONFLICT DO NOTHING;

-- A few of the stock seed's dreams get his new symbols too, where they are about them (by title:
-- a title that is not there is skipped).
INSERT INTO "_DreamToSymbol" ("A", "B")
SELECT dr.id, s.id
FROM (VALUES
  ($$The Butterfly Dream$$, $$butterfly$$),
  ($$The Debate on the Joy of Fish$$, $$Huizi$$),
  ($$Huizi’s ailanthus tree$$, $$Huizi$$),
  ($$Huizi’s ailanthus tree$$, $$useless tree$$),
  ($$Crippled Shu$$, $$useless tree$$),
  ($$Three in the morning$$, $$monkeys$$)
) AS old(title, symbol)
CROSS JOIN "User" u
JOIN "Dream" dr ON dr."userId" = u.id AND dr.title = old.title
JOIN "Symbol" s ON s."authorId" = u.id AND lower(s.name) = lower(old.symbol)
WHERE u.email = 'zhuangzi@dreamingsheep.net'
ON CONFLICT DO NOTHING;

-- His bedtimes, one row per day as the bedtime form keeps them (night-anchored): the row of day N
-- holds the bedtime of the night N → N+1 (after midnight still counts as N's) and the wake-up
-- time of the morning of N. Its day is N's midnight in his time zone. About one night in eight
-- he forgot to note, but never a late one. Before a sad or scary dream he goes to bed after one;
-- on Friday and Saturday nights after midnight; else between 23:05 and 23:50. He gets up before
-- half past seven on weekdays, later at the weekend, and after nine after a lucid morning.
WITH nights AS (
  SELECT g::date AS day,
    extract(isodow FROM g)::int AS dow,
    abs(hashtext(g::date::text)::bigint) % 100 AS dice,
    abs(hashtext(g::date::text || ' bed')::bigint) AS jb,
    abs(hashtext(g::date::text || ' wake')::bigint) AS jw,
    EXISTS (SELECT 1 FROM demo_dream d WHERE d.day = g::date + 1 AND d.mood <= 2) AS bad_night_ahead,
    EXISTS (SELECT 1 FROM demo_dream d WHERE d.day = g::date AND d.type = 'LUCID' AND d."time" = 'MORNING') AS slept_in
  FROM generate_series(
    (SELECT min(day) FROM demo_dream) - 1,
    (now() AT TIME ZONE 'Europe/Budapest')::date - 1,
    interval '1 day'
  ) g
)
INSERT INTO "SleepingTime" ("createdAt", "updatedAt", "sleepingAt", bedtime, "wakeUpTime", "userId")
SELECT now(), now(),
  (n.day::timestamp AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC',
  ((n.day + make_interval(mins => (CASE
      WHEN n.bad_night_ahead THEN 24 * 60 + 75 + n.jb % 56
      WHEN n.dow IN (5, 6) THEN 24 * 60 + 10 + n.jb % 51
      ELSE 23 * 60 + 5 + n.jb % 46
    END)::int)) AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC',
  ((n.day + make_interval(mins => (CASE
      WHEN n.slept_in THEN 9 * 60 + 5 + n.jw % 36
      WHEN n.dow IN (6, 7) THEN 8 * 60 + 30 + n.jw % 61
      ELSE 6 * 60 + 45 + n.jw % 41
    END)::int)) AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC',
  u.id
FROM nights n
CROSS JOIN "User" u
WHERE u.email = 'zhuangzi@dreamingsheep.net'
  AND (n.dice >= 12 OR n.bad_night_ahead OR n.slept_in)
  AND NOT EXISTS (
    SELECT 1 FROM "SleepingTime" st
    WHERE st."userId" = u.id
      AND st."sleepingAt" = (n.day::timestamp AT TIME ZONE 'Europe/Budapest') AT TIME ZONE 'UTC'
  );

-- Bedtime tracking and advanced charting on, so Stats has its sleep chart and its filters.
UPDATE "User"
SET "trackSleepingTime" = true, "advancedCharting" = true, "updatedAt" = now()
WHERE email = 'zhuangzi@dreamingsheep.net';

COMMIT;
