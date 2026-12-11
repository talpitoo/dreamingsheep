import db from "db"
import { dreamWhere } from "src/core/clientFilter"
import { resolver } from "src/core/resolver"
import type { Ctx } from "src/core/types"
import {
  buildDreamSearchWhere,
  type DreamSearchValues,
} from "src/dreams/utils/buildDreamSearchWhere"
import {
  ANSWER_JSON_SCHEMA,
  buildChatPrompt,
  chatSystemPrompt,
  dreamCount,
  parseAnswer,
  parseSayInput,
  placeholderAnswer,
} from "src/electricSheep/chatPrompt"
import { assertElectricSheepOn } from "src/electricSheep/consent"
import { consult } from "src/electricSheep/consult"
import type { ChatLink, SayResult } from "src/electricSheep/conversation"
import { linkBounds, resolveLinks } from "src/electricSheep/links"
import { findMentions } from "src/electricSheep/mentions"
import { PLACEHOLDER_MODEL } from "src/electricSheep/provider"
import { sheepSight, type SheepSight } from "src/electricSheep/sheepSight"
import { getBlogs } from "src/pages/api/blog/get-blogs"

// The blog's posts, read from disk like the blog's own pages do. They change with a deploy only,
// so production reads them once; a failure is "no posts to point at", never an error.
let posts: { slug: string; title: string }[] | null = null
function blogPosts(): { slug: string; title: string }[] {
  if (posts && process.env.NODE_ENV === "production") return posts
  try {
    posts = getBlogs()
      .filter((blog) => typeof blog.title === "string" && blog.href)
      .map((blog) => ({ slug: blog.href, title: blog.title }))
  } catch {
    posts = []
  }
  return posts
}

// How many of the caller's own dreams a Search or Stats link finds, as the end of its label:
// what the page behind the link will show, so a range is cut at the dreamer's own midnight, as
// that page cuts it (linkBounds), never at the server's. A count that fails is left out: its
// error could carry the search's words into the log.
async function counted(
  userId: number,
  search: DreamSearchValues,
  zone: string | null
): Promise<string> {
  try {
    const filters = { ...search, range: undefined, custom: undefined }
    const bounds = linkBounds(search, zone, new Date())
    // a range that cannot be cut where the page cuts it (no time zone came along): no number
    if (bounds === undefined) return ""
    const dreams = await db.dream.count({
      where: {
        AND: [
          dreamWhere(buildDreamSearchWhere(filters)),
          ...(bounds ? [{ dreamAt: bounds }] : []),
          { userId },
        ],
      },
    })
    return dreamCount(dreams)
  } catch {
    return ""
  }
}

// A typed message to the electric sheep (issue #49). Stateless: the browser sends the conversation
// so far, nothing is stored and nothing is logged. The only errors thrown carry no text of the
// user's: rpc-server logs every throw.
export default resolver.pipe(
  resolver.authorize(),
  async (input: unknown, ctx: Ctx): Promise<SayResult> => {
    const userId = ctx.session.userId!
    const said = parseSayInput(input)
    const who = await assertElectricSheepOn(userId)

    // What the sheep sees (maintainer, 2026-12-10): the journal, the page in view and the card it
    // stands on, read from the caller's own rows for this one message. The browser only names
    // the page's cards and filters; a card that is not there (deleted since, or never the
    // caller's) is no card, and the message is answered without it. Refusing it would leave a
    // conversation stuck on a shrug for as long as the tab remembers the card.
    // Read by `consult`, once the day's reservation is made: at the limit nothing is read, and
    // neither is it for a demo account's canned answer (`seen.sight` stays null).
    const seen: { sight: SheepSight | null } = { sight: null }
    const blog = blogPosts()
    const answer = await consult(
      { userId, role: who.role },
      async () => {
        const sight = await sheepSight(userId, said)
        seen.sight = sight
        return {
          system: chatSystemPrompt(blog),
          user: buildChatPrompt({
            text: said.text,
            history: said.history,
            page: said.page,
            today: said.today,
            journal: sight.journal,
            view: sight.view,
            card: sight.card,
          }),
        }
      },
      {},
      { budget: "message", effort: "low", schema: ANSWER_JSON_SCHEMA }
    )
    if (!answer.ok) return answer

    const { sight } = seen
    const { text, links: picked } =
      answer.model === PLACEHOLDER_MODEL
        ? placeholderAnswer(said.text, sight?.came ?? null)
        : parseAnswer(answer.text)
    if (text === "") return { ok: false, reason: "unavailable" }

    // The links are picked by the model from a fixed list and made by us: checked against the
    // user's own and switched-on symbols and the blog's posts, addressed and labelled here. Only
    // the advanced Stats page follows a link's filters.
    const world = {
      symbols: sight?.symbols ?? [],
      posts: blog,
      advancedCharting: sight?.advancedCharting ?? false,
    }
    const links: ChatLink[] = await Promise.all(
      resolveLinks(picked, world).map(async ({ href, label, search }) => ({
        href,
        label: search ? label + (await counted(userId, search, said.zone)) : label,
      }))
    )
    // The symbols of theirs the answer names, by where they stand in its text: found by our
    // code in the finished answer (the model marks nothing), for the bubble to link those words
    return { ok: true, text, links, mentions: findMentions(text, world.symbols) }
  }
)
