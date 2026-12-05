import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db, { Prisma } from "db"
import { clientOrderBy, sleepingTimeWhere } from "src/core/clientFilter"

interface GetSleepingTimesInput
  extends Pick<Prisma.SleepingTimeFindManyArgs, "where" | "orderBy"> {}

export default resolver.pipe(
  resolver.authorize(),
  async ({ where: clientWhere, orderBy }: GetSleepingTimesInput, ctx: Ctx) => {
    // the user's own nights only; the client's filter may not reach beyond them (clientFilter.ts)
    const where = { AND: [sleepingTimeWhere(clientWhere), { userId: ctx.session.userId! }] }

    const sleepingTimes = await db.sleepingTime.findMany({
      where,
      orderBy: clientOrderBy("SleepingTime", orderBy),
    })

    return sleepingTimes
  }
)
