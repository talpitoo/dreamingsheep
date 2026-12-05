import { resolver } from "src/core/resolver"
import { Ctx } from "src/core/types"
import db, { Prisma } from "db"
import { sleepingTimeWhere } from "src/core/clientFilter"

interface GetSleepingTimeInput extends Pick<Prisma.SleepingTimeFindFirstArgs, "where"> {}

export default resolver.pipe(
  resolver.authorize(),
  async ({ where: clientWhere }: GetSleepingTimeInput, ctx: Ctx) => {
    // the user's own nights only; the client's filter may not reach beyond them (clientFilter.ts)
    const where = { AND: [sleepingTimeWhere(clientWhere), { userId: ctx.session.userId! }] }

    const sleepingTime = await db.sleepingTime.findFirst({
      where,
    })

    return sleepingTime
  }
)
