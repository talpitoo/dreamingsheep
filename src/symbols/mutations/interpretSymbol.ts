import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { NotFoundError } from "src/core/errors"
import db from "db"
import { z } from "zod"
import { assertElectricSheepOn } from "src/electricSheep/consent"
import { consult } from "src/electricSheep/consult"
import {
  newInterpretation,
  parseInterpretation,
  type InterpretResult,
} from "src/electricSheep/interpretation"
import {
  buildSymbolPrompt,
  MAX_SYMBOL_DREAMS,
  MIN_SYMBOL_DREAMS,
  SYSTEM_PROMPT,
} from "src/electricSheep/prompts"

const InterpretSymbol = z.object({
  id: z.number(),
})

// Nothing here logs, and the only errors thrown carry no dream text: rpc-server logs every throw.
export default resolver.pipe(
  resolver.zod(InterpretSymbol),
  resolver.authorize(),
  async ({ id }, ctx: Ctx): Promise<InterpretResult> => {
    const userId = ctx.session.userId!
    const who = await assertElectricSheepOn(userId)

    // only the user's own creations: a built-in or another user's symbol is a 404
    const symbol = await db.symbol.findFirst({ where: { id, authorId: userId, builtIn: false } })
    if (!symbol) throw new NotFoundError()

    // a symbol is read once: asking again returns the saved reading, nothing is sent
    const saved = parseInterpretation(symbol.interpretation)
    if (saved) return { ok: true, interpretation: saved }

    // only this user's own dreams are counted and read
    const tagged = { userId, symbols: { some: { id } } }
    const totalDreams = await db.dream.count({ where: tagged })
    if (totalDreams < MIN_SYMBOL_DREAMS) return { ok: false, reason: "thin" }

    const dreams = await db.dream.findMany({
      where: tagged,
      orderBy: { dreamAt: "desc" },
      take: MAX_SYMBOL_DREAMS,
      include: { symbols: true },
    })

    const built = buildSymbolPrompt({
      id: symbol.id,
      name: symbol.name,
      description: symbol.description,
      totalDreams,
      dreams,
    })
    const answer = await consult(
      { userId, role: who.role },
      { system: SYSTEM_PROMPT, user: built.user }
    )
    if (!answer.ok) return answer

    const interpretation = newInterpretation(answer.text, answer.model, built.partial)
    await db.symbol.updateMany({
      where: { id, authorId: userId, builtIn: false },
      data: { interpretation },
    })
    return { ok: true, interpretation }
  }
)
