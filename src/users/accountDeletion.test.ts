import { describe, expect, it } from "vitest"
import { Prisma } from "db"
import { accountDeletion } from "./accountDeletion"

const USER_ID = 7

type Call = { model: string; action: "deleteMany" | "delete"; where: Record<string, unknown> }

// Stands in for the Prisma client: it writes down what it is asked to delete, in order, and
// hands each call back as the operation a transaction would run.
const recorder = () => {
  const calls: Call[] = []
  const note = (model: string, action: Call["action"]) => (args: { where: Call["where"] }) => {
    const call = { model, action, where: args.where }
    calls.push(call)
    return call
  }
  const client = new Proxy(
    {},
    {
      get: (_, model: string) => ({
        deleteMany: note(model, "deleteMany"),
        delete: note(model, "delete"),
      }),
    }
  )
  return { calls, client: client as unknown as Parameters<typeof accountDeletion>[0] }
}

const asked = () => {
  const { calls, client } = recorder()
  const operations = accountDeletion(client, USER_ID)
  return { calls, operations }
}

// every column of the schema that points at a user, and whether the database removes such a
// row by itself when the user goes (`onDelete: Cascade`)
const LINKS_TO_A_USER = Prisma.dmmf.datamodel.models.flatMap((model) =>
  model.fields
    .filter((field) => field.kind === "object" && field.type === "User")
    .filter((field) => (field.relationFromFields ?? []).length > 0)
    .map((field) => ({
      model: model.name.charAt(0).toLowerCase() + model.name.slice(1),
      column: (field.relationFromFields as string[])[0] as string,
      cascades: field.relationOnDelete === "Cascade",
    }))
)

describe("accountDeletion", () => {
  it("deletes a password reset link that was never used", () => {
    // Token.userId refuses: while one row points at the user, the user cannot be deleted
    expect(asked().calls).toContainEqual({
      model: "token",
      action: "deleteMany",
      where: { userId: USER_ID },
    })
  })

  it("deletes the sessions of every device, not only of the one that asks", () => {
    // a session row says who is logged in by itself, so every device's goes with the account
    expect(asked().calls).toContainEqual({
      model: "session",
      action: "deleteMany",
      where: { userId: USER_ID },
    })
  })

  it("deletes the bedtimes and wake-up times", () => {
    expect(asked().calls).toContainEqual({
      model: "sleepingTime",
      action: "deleteMany",
      where: { userId: USER_ID },
    })
  })

  it("deletes the dreams and the user's own symbols", () => {
    const { calls } = asked()
    expect(calls).toContainEqual({ model: "dream", action: "deleteMany", where: { userId: 7 } })
    expect(calls).toContainEqual({ model: "symbol", action: "deleteMany", where: { authorId: 7 } })
  })

  it("deletes the user last, once nothing points at it any more", () => {
    const { calls } = asked()
    expect(calls.at(-1)).toEqual({ model: "user", action: "delete", where: { id: USER_ID } })
    expect(calls.filter((call) => call.model === "user")).toHaveLength(1)
  })

  it("hands the transaction its operations in the order they were asked for", () => {
    const { calls, operations } = asked()
    expect(operations).toEqual(calls)
  })

  it("reads the schema", () => {
    // the two tests below say nothing if this list is empty
    expect(LINKS_TO_A_USER.map((link) => `${link.model}.${link.column}`)).toEqual(
      expect.arrayContaining(["token.userId", "dream.userId", "symbol.authorId"])
    )
  })

  it("leaves out no model that points at a user, unless the database removes its rows itself", () => {
    // a model added to the schema later fails here until it cascades or is deleted by name
    const { calls } = asked()
    for (const link of LINKS_TO_A_USER.filter((link) => !link.cascades)) {
      expect(calls, `${link.model}.${link.column} is left behind`).toContainEqual({
        model: link.model,
        action: "deleteMany",
        where: { [link.column]: USER_ID },
      })
    }
  })

  it("names this account's rows and nothing else", () => {
    // an empty `where` would empty the table for everyone
    const { calls } = asked()
    for (const call of calls.filter((call) => call.action === "deleteMany")) {
      const link = LINKS_TO_A_USER.find((link) => link.model === call.model)
      expect(link, `${call.model} has no column that points at a user`).toBeDefined()
      expect(call.where).toEqual({ [link!.column]: USER_ID })
    }
  })
})
