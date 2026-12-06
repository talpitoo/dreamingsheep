import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { NotFoundError } from "src/core/errors"
import db, { Prisma } from "db"
import { z } from "zod"

const ForgetDreamInterpretation = z.object({
  id: z.number(),
})

// works with the electric sheep switched off too: a reading can always be taken back
export default resolver.pipe(
  resolver.zod(ForgetDreamInterpretation),
  resolver.authorize(),
  async ({ id }, ctx: Ctx): Promise<{ forgotten: true }> => {
    // scoped to the logged-in user — another user's dream is a 404, like a missing one
    const { count } = await db.dream.updateMany({
      where: { id, userId: ctx.session.userId! },
      data: { interpretation: Prisma.DbNull },
    })
    if (count === 0) throw new NotFoundError()
    return { forgotten: true }
  }
)
