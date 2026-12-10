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
import { journalNumbers } from "src/electricSheep/journalNumbers"
import { resolveLinks } from "src/electricSheep/links"
import {
  MIN_SYMBOL_DREAMS,
  buildDreamAbout,
  buildSymbolAbout,
  isDreamTooThin,
} from "src/electricSheep/prompts"
import { PLACEHOLDER_MODEL } from "src/electricSheep/provider"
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

// How many of the caller's own dreams a Search or Stats link finds, as the end of its label. A
// count that fails is left out: its error could carry the search's words into the log.
async function counted(userId: number, search: DreamSearchValues): Promise<string> {
  try {
    const dreams = await db.dream.count({
      where: { AND: [dreamWhere(buildDreamSearchWhere(search)), { userId }] },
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

    // The card the conversation is about is only named by the browser: it is read here, from the
    // caller's own rows, and what is too little to be read by its button is not sent with a
    // message either. A card that is not there (deleted since, or never the caller's) is no card:
    // the message is answered without one. Refusing it would leave the conversation stuck on a
    // shrug for as long as the tab remembers the card.
    let about: string | null = null
    if (said.about?.kind === "dream") {
      const dream = await db.dream.findFirst({
        where: { id: said.about.id, userId },
        include: { symbols: true },
      })
      if (dream && !isDreamTooThin(dream.description)) {
        about = buildDreamAbout(dream, await journalNumbers(userId, dream.symbols))
      }
    } else if (said.about?.kind === "symbol") {
      // only the user's own creations, as for the symbol's button
      const symbol = await db.symbol.findFirst({
        where: { id: said.about.id, authorId: userId, builtIn: false },
      })
      const [dreams, totalDreams] = symbol
        ? await Promise.all([
            db.dream.count({ where: { userId, symbols: { some: { id: symbol.id } } } }),
            db.dream.count({ where: { userId } }),
          ])
        : [0, 0]
      // its name, its note and its counts: its dreams went with the button's click, not again
      if (symbol && dreams >= MIN_SYMBOL_DREAMS) {
        about = buildSymbolAbout({
          name: symbol.name,
          description: symbol.description,
          dreams,
          totalDreams,
        })
      }
    }

    const blog = blogPosts()
    const answer = await consult(
      { userId, role: who.role },
      { system: chatSystemPrompt(blog), user: buildChatPrompt({ ...said, about }) },
      {},
      { budget: "message", effort: "low", schema: ANSWER_JSON_SCHEMA }
    )
    if (!answer.ok) return answer

    const { text, links: picked } =
      answer.model === PLACEHOLDER_MODEL
        ? placeholderAnswer(said.text, about !== null)
        : parseAnswer(answer.text)
    if (text === "") return { ok: false, reason: "unavailable" }

    // The links are picked by the model from a fixed list and made by us: checked against the
    // user's own and switched-on symbols and the blog's posts, addressed and labelled here.
    let links: ChatLink[] = []
    if (Array.isArray(picked) && picked.length > 0) {
      const [symbols, settings] = await Promise.all([
        db.symbol.findMany({
          where: { OR: [{ authorId: userId }, { relatedTo: { some: { id: userId } } }] },
          select: { id: true, name: true },
        }),
        // which Stats page they have: only the advanced one follows a link's filters
        db.user.findFirst({ where: { id: userId }, select: { advancedCharting: true } }),
      ])
      const world = { symbols, posts: blog, advancedCharting: !!settings?.advancedCharting }
      links = await Promise.all(
        resolveLinks(picked, world).map(async ({ href, label, search }) => ({
          href,
          label: search ? label + (await counted(userId, search)) : label,
        }))
      )
    }
    return { ok: true, text, links }
  }
)
