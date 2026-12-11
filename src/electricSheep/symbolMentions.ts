import db from "db"
import { findMentions, type Mention, type NamedSymbol } from "src/electricSheep/mentions"

// The symbols someone has: the ones they made up and the built-in ones they switched on. What
// the electric sheep is told of (sheepSight.ts), what a link under an answer can lead to
// (links.ts), and what an answer can name (mentions.ts).
export const ownAndSwitchedOn = (userId: number) => ({
  OR: [{ authorId: userId }, { relatedTo: { some: { id: userId } } }],
})

// What is read of each of them to find it in an answer and to link it
export const NAMED_SYMBOL = { id: true, name: true, icon: true, builtIn: true } as const

/**
 * Where an interpretation names the caller's symbols. Read rights only: one look at their own
 * list. The answer is there already, so a read that fails costs its links and nothing else, and
 * says nothing: its error could carry no text of theirs, but `rpc-server` logs every throw.
 */
export async function mentionsIn(userId: number, text: string): Promise<Mention[]> {
  try {
    const symbols: NamedSymbol[] = await db.symbol.findMany({
      where: ownAndSwitchedOn(userId),
      select: NAMED_SYMBOL,
    })
    return findMentions(text, symbols)
  } catch {
    return []
  }
}
