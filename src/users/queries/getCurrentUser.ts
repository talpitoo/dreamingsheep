import { Ctx } from "src/core/types"
import db from "db"
import { isInternalAccount } from "src/users/internalAccounts"

export default async function getCurrentUser(_ = null, { session }: Ctx) {
  if (!session.userId) return null

  const user = await db.user.findFirst({
    where: { id: session.userId },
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

  // whether Google Analytics marks this account's visits internal (src/users/internalAccounts.ts):
  // one boolean, the list itself stays on the server
  return (
    user && { ...user, internal: isInternalAccount(user.email, process.env.GA_INTERNAL_ACCOUNTS) }
  )
}
