import type { PrismaClient, PrismaPromise } from "db"

type Tables = Pick<PrismaClient, "token" | "session" | "sleepingTime" | "dream" | "symbol" | "user">

// Everything an account's deletion removes, for one transaction, the user last. The database
// removes by itself only what cascades in the schema (dreams, the user's own symbols, the
// sign-up code, which built-in symbols are switched on). The other three are named here:
//   - Token: its foreign key refuses the user's deletion while one row points at it, and a
//     password reset link that was never used is such a row;
//   - Session: its key only empties `userId`, while the row itself says who is logged in
//     (`publicData`), so the sessions of every device go with the account;
//   - SleepingTime: its key only empties `userId` too, and a bedtime without an owner is still
//     somebody's bedtime.
// `accountDeletion.test.ts` reads the schema: a model that points at a user and neither cascades
// nor is named here fails it.
export const accountDeletion = (db: Tables, userId: number): PrismaPromise<unknown>[] => [
  db.token.deleteMany({ where: { userId } }),
  db.session.deleteMany({ where: { userId } }),
  db.sleepingTime.deleteMany({ where: { userId } }),
  db.dream.deleteMany({ where: { userId } }),
  db.symbol.deleteMany({ where: { authorId: userId } }),
  db.user.delete({ where: { id: userId } }),
]
