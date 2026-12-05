import db from "db"

// the symbols a user may tag a dream with: built-in ones, their own, and those related to them.
// Same scope as getAutocompleteSymbols; ids outside it (another user's symbol, a deleted one) are dropped.
export async function allowedSymbolIds(userId: number, ids: number[]): Promise<number[]> {
  if (ids.length === 0) return []
  const symbols = await db.symbol.findMany({
    where: {
      id: { in: ids },
      OR: [{ builtIn: true }, { authorId: userId }, { relatedTo: { some: { id: userId } } }],
    },
    select: { id: true },
  })
  return symbols.map((symbol) => symbol.id)
}
