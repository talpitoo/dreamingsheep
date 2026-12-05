import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db from "db"
import { CreateDream } from "src/dreams/validations"
import { allowedSymbolIds } from "src/symbols/allowedSymbolIds"

export default resolver.pipe(
  resolver.zod(CreateDream),
  resolver.authorize(),
  async (input, ctx: Ctx) => {
    const { symbols, ...data } = input
    // a foreign or deleted id is dropped, not an error: a dream queued offline must not get stuck
    const symbolIds = await allowedSymbolIds(
      ctx.session.userId!,
      (symbols ?? []).map((sym) => sym.id)
    )
    const dream = await db.dream.create({
      data: {
        ...data,
        symbols: {
          connect: symbolIds.map((id) => ({ id })),
        },
        user: {
          connect: { id: ctx.session.userId || undefined },
        },
      },
    })

    return dream
  }
)
