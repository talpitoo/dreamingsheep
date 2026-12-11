import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { NotFoundError } from "src/core/errors"
import db from "db"
import { z } from "zod"
import { assertElectricSheepOn } from "src/electricSheep/consent"
import { consult } from "src/electricSheep/consult"
import type { InterpretResult } from "src/electricSheep/interpretation"
import { journalNumbers } from "src/electricSheep/journalNumbers"
import { buildDreamPrompt, isDreamTooThin, SYSTEM_PROMPT } from "src/electricSheep/prompts"
import { mentionsIn } from "src/electricSheep/symbolMentions"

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

    if (isDreamTooThin(dream.description)) return { ok: false, reason: "thin" }

    const built = buildDreamPrompt(dream, await journalNumbers(userId, dream.symbols))
    const answer = await consult(
      { userId, role: who.role },
      { system: SYSTEM_PROMPT, user: built.user }
    )
    if (!answer.ok) return answer

    // nothing is saved: the answer goes to the tab that asked, and every ask is a new one
    return {
      ok: true,
      text: answer.text,
      partial: built.partial,
      mentions: await mentionsIn(userId, answer.text),
    }
  }
)
