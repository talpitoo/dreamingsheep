import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db, { Prisma } from "db"
import { clientOrderBy, symbolWhere } from "src/core/clientFilter"

interface GetSymbolsWithoutDreamsInput
  extends Pick<Prisma.SymbolFindManyArgs, "where" | "orderBy"> {}

// used by the predefined-symbols picker on Settings — built-in symbols only,
// regardless of the client-supplied where (files in queries/ are public RPC endpoints!);
// that where may only name a symbol's columns, never its dreams or its users (clientFilter.ts)
export default resolver.pipe(
  resolver.authorize(),
  async ({ where, orderBy }: GetSymbolsWithoutDreamsInput, ctx: Ctx) => {
    return await db.symbol.findMany({
      where: { AND: [symbolWhere(where, ctx.session.userId!), { builtIn: true }] },
      orderBy: clientOrderBy("Symbol", orderBy),
      select: {
        id: true,
        createdAt: true,
        updatedAt: true,
        code: true,
        name: true,
        description: true,
        picture: true,
        icon: true,
        builtIn: true,
        authorId: true,
        // Exclude the 'dreams' relationship here
      },
    })
  }
)
