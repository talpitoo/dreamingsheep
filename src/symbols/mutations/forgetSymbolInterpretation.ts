import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { NotFoundError } from "src/core/errors"
import db, { Prisma } from "db"
import { z } from "zod"

const ForgetSymbolInterpretation = z.object({
  id: z.number(),
})

// works with the electric sheep switched off too: a reading can always be taken back
export default resolver.pipe(
  resolver.zod(ForgetSymbolInterpretation),
  resolver.authorize(),
  async ({ id }, ctx: Ctx): Promise<{ forgotten: true }> => {
    // only the user's own creations: a built-in or another user's symbol is a 404
    const { count } = await db.symbol.updateMany({
      where: { id, authorId: ctx.session.userId!, builtIn: false },
      data: { interpretation: Prisma.DbNull },
    })
    if (count === 0) throw new NotFoundError()
    return { forgotten: true }
  }
)
