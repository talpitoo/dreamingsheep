import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db, { Prisma } from "db"
import { dreamWhere } from "src/core/clientFilter"

interface GetDreamsInput extends Pick<Prisma.DreamGroupByArgs, "by" | "where"> {}

export default resolver.pipe(
  resolver.authorize(),
  async ({ by = [], where: clientWhere }: GetDreamsInput, ctx: Ctx) => {
    // the user's own dreams only; the client's filter may not reach beyond them (clientFilter.ts)
    const where = { AND: [dreamWhere(clientWhere), { userId: ctx.session.userId! }] }

    const dreams = await db.dream.groupBy({
      by,
      _count: {
        _all: true,
        mood: true,
      },
      where,
    })

    return dreams
  }
)
