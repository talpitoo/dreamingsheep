import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { paginate } from "src/core/paginate"
import db, { Prisma } from "db"
import { clientOrderBy, dreamWhere } from "src/core/clientFilter"
import { withoutSymbolReadings } from "src/electricSheep/interpretation"

interface GetDreamsInput
  extends Pick<Prisma.DreamFindManyArgs, "where" | "orderBy" | "skip" | "take"> {}

export default resolver.pipe(
  resolver.authorize(),
  async ({ where: clientWhere, orderBy: clientOrder, skip, take }: GetDreamsInput, ctx: Ctx) => {
    // ALWAYS scoped to the logged-in user — dreams are private, no exceptions
    // (the public homepage aggregates its stats server-side in gSSP instead).
    // The client's own filter may only name a dream's columns and its symbols' (clientFilter.ts).
    const where = { AND: [dreamWhere(clientWhere), { userId: ctx.session.userId! }] }
    const orderBy = clientOrderBy("Dream", clientOrder)
    const {
      items: dreams,
      hasMore,
      nextPage,
      count,
    } = await paginate({
      skip,
      take,
      count: () => db.dream.count({ where }),
      query: (paginateArgs) => {
        return db.dream.findMany({
          ...(paginateArgs?.skip ? { skip: paginateArgs.skip } : {}),
          ...(paginateArgs?.take ? { take: paginateArgs.take } : {}),
          where,
          orderBy,
          // fixed on the server: a client-supplied include is not scoped to the user
          include: { symbols: true },
        })
      },
    })

    return {
      dreams: dreams.map(withoutSymbolReadings),
      nextPage,
      hasMore,
      count,
    }
  }
)
