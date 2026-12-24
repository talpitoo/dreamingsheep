import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db from "db"
import { accountDeletion } from "src/users/accountDeletion"

export default resolver.pipe(resolver.authorize(), async (_, ctx: Ctx) => {
  try {
    const { userId } = ctx.session

    await db.$transaction(accountDeletion(db, userId!))
    // this device's own row went with the others; what is left to do here is its cookies
    await ctx.session.$revoke()
    return true
  } catch (error) {
    console.log(error)
    return false
  }
})
