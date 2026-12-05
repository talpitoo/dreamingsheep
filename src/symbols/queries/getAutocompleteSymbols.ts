import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import { paginate } from "src/core/paginate"
import db, { Prisma } from "db"
import { clientOrderBy, symbolWhere } from "src/core/clientFilter"
import { withoutReading } from "src/electricSheep/interpretation"

interface GetSymbolsInput
  extends Pick<Prisma.SymbolFindManyArgs, "where" | "orderBy" | "skip" | "take"> {}

export default resolver.pipe(
  resolver.authorize(),
  async ({ where, orderBy: clientOrder, skip, take }: GetSymbolsInput, ctx: Ctx) => {
    // authorize() above guarantees a logged-in session
    const userId = ctx.session.userId!
    // regardless of the client-supplied where, never expose other users' symbols; that where may
    // only name a symbol's columns, never its dreams or its users (clientFilter.ts)
    const scopedWhere = {
      AND: [
        symbolWhere(where, userId),
        {
          OR: [{ builtIn: true }, { relatedTo: { some: { id: userId } } }, { authorId: userId }],
        },
      ],
    }
    const orderBy = clientOrderBy("Symbol", clientOrder)
    const {
      items: symbols,
      hasMore,
      nextPage,
      count,
    } = await paginate({
      skip,
      take,
      count: () => db.symbol.count({ where: scopedWhere }),
      query: (paginateArgs) =>
        db.symbol.findMany({
          ...(paginateArgs?.skip ? { skip: paginateArgs.skip } : {}),
          ...(paginateArgs?.take ? { take: paginateArgs.take } : {}),
          where: scopedWhere,
          orderBy,
        }),
    })

    return {
      symbols: symbols.map(withoutReading),
      nextPage,
      hasMore,
      count,
    }
  }
)
