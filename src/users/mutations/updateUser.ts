import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db from "db"
import { UpdateUser, optInToStore } from "src/users/validations"
import { Role } from "src/core/types"

export default resolver.pipe(
  resolver.zod(UpdateUser),
  resolver.authorize(),
  async ({ id: _clientSuppliedId, ...data }, ctx: Ctx) => {
    const { username, trackSleepingTime, advancedCharting } = data
    const userId = ctx.session.userId!
    // "related" symbols are the built-in ones a user keeps switched on; a foreign or missing id
    // is dropped silently, so another user's private symbol can never be related
    const allowed = data.relatedSymbols
      ? await db.symbol.findMany({
          where: {
            id: { in: data.relatedSymbols.map((symbol) => symbol.id) },
            OR: [{ builtIn: true }, { authorId: userId }],
          },
          select: { id: true },
        })
      : undefined
    // the client-supplied id is deliberately ignored — users may only ever update THEMSELVES
    const user = await db.user.update({
      where: { id: userId },
      data: {
        // never the email: it was confirmed by mail at signup and is not Settings' to change
        // (the schema has none, so a request cannot name one)
        // undefined for every card but Account, like the two switches for every card but their
        // own: Prisma then leaves the stored value alone
        username,
        trackSleepingTime,
        advancedCharting,
        // undefined when the request did not carry it: Prisma then leaves the stored opt-in alone.
        // Only the Electric sheep card in Settings sends it, so no other save can change consent;
        // and a tick counts only with the label's current wording (optInToStore).
        electricSheep: optInToStore(data),
        relatedSymbols: {
          set: allowed,
        },
      },
      // mirrors the select of getCurrentUser: never the full row (hashedPassword)
      select: {
        id: true,
        email: true,
        role: true,
        username: true,
        trackSleepingTime: true,
        advancedCharting: true,
        electricSheep: true,
      },
    })

    await ctx.session.$setPublicData({ role: user.role as Role, username: user.username })

    return user
  }
)
