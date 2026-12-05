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
import { buildDreamPrompt, isDreamTooThin, SYSTEM_PROMPT } from "src/electricSheep/prompts"

const InterpretDream = z.object({
  id: z.number(),
})

// Nothing here logs, and the only errors thrown carry no dream text: rpc-server logs every throw.
export default resolver.pipe(
  resolver.zod(InterpretDream),
  resolver.authorize(),
  async ({ id }, ctx: Ctx): Promise<InterpretResult> => {
    const userId = ctx.session.userId!
    const who = await assertElectricSheepOn(userId)

    // scoped to the logged-in user — another user's dream is a 404, like a missing one
    const dream = await db.dream.findFirst({ where: { id, userId }, include: { symbols: true } })
    if (!dream) throw new NotFoundError()

    // a dream is read once: asking again returns the saved reading, nothing is sent
    const saved = parseInterpretation(dream.interpretation)
    if (saved) return { ok: true, interpretation: saved }

    if (isDreamTooThin(dream.description)) return { ok: false, reason: "thin" }

    const [totalDreams, symbolCounts] = await Promise.all([
      db.dream.count({ where: { userId } }),
      Promise.all(
        dream.symbols.map(async (symbol) => ({
          name: symbol.name,
          dreams: await db.dream.count({ where: { userId, symbols: { some: { id: symbol.id } } } }),
        }))
      ),
    ])

    const built = buildDreamPrompt(dream, { totalDreams, symbolCounts })
    const answer = await consult(
      { userId, role: who.role },
      { system: SYSTEM_PROMPT, user: built.user }
    )
    if (!answer.ok) return answer

    const interpretation = newInterpretation(answer.text, answer.model, built.partial)
    await db.dream.updateMany({ where: { id, userId }, data: { interpretation } })
    return { ok: true, interpretation }
  }
)
