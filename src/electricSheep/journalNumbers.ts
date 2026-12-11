import db from "db"
import { MAX_DREAM_SYMBOLS, type JournalNumbers } from "./prompts"

// The numbers a dream is sent with: how many dreams the journal has, and on how many of them each
// of the dream's symbols sits. Only this user's own dreams are counted, and only for the symbols
// the prompt lists (the builder takes the same first ones), so a dream with hundreds of tags
// cannot start hundreds of queries.
export async function journalNumbers(
  userId: number,
  symbols: { id: number }[]
): Promise<JournalNumbers> {
  const [totalDreams, symbolCounts] = await Promise.all([
    db.dream.count({ where: { userId } }),
    Promise.all(
      symbols.slice(0, MAX_DREAM_SYMBOLS).map(async (symbol) => ({
        id: symbol.id,
        dreams: await db.dream.count({ where: { userId, symbols: { some: { id: symbol.id } } } }),
      }))
    ),
  ])
  return { totalDreams, symbolCounts }
}
