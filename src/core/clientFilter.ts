import { Prisma } from "db"

// The list queries take a Prisma `where` and `orderBy` straight from the client. Scoping the top
// level to the session user is not enough: Prisma filters can walk along relations (a dream's
// symbols, a symbol's dreams, their users), and what they find there is NOT limited to the caller.
// The number of rows that come back then answers yes/no questions about another user's rows.
//
// So a client filter may only name the model's own columns. A relation is refused unless it has a
// rule below, and there are exactly two, the two the app itself sends:
//   - Dream.symbols: `some` / `none` / `every`, filtered by the symbols' own columns only;
//   - Symbol.relatedTo: `some` / `none`, and it always means the logged-in user, whatever was sent.
// A relation added to the schema later is closed until someone writes a rule for it: the list of
// columns comes from the Prisma schema itself.

type Model = "Dream" | "Symbol" | "SleepingTime"
type Where = Record<string, unknown>
type RelationRule = (filter: unknown) => unknown
type Rules = Record<string, RelationRule>

export class ClientFilterError extends Error {
  name = "ClientFilterError"
  statusCode = 400
  // never repeats what the client sent: the rpc handler logs every thrown error
  constructor(message = "This filter is not allowed") {
    super(message)
  }
}

const COMBINATORS = ["AND", "OR", "NOT"]

const columns = (() => {
  const cache = new Map<Model, Set<string>>()
  return (model: Model): Set<string> => {
    let known = cache.get(model)
    if (!known) {
      const fields = Prisma.dmmf.datamodel.models.find((m) => m.name === model)?.fields ?? []
      // "object" is a relation; everything else (scalar, enum) is a column of the model itself
      known = new Set(fields.filter((field) => field.kind !== "object").map((field) => field.name))
      cache.set(model, known)
    }
    return known
  }
})()

const isPlainObject = (value: unknown): value is Where =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype

function walk(model: Model, where: unknown, rules: Rules): Where {
  if (!isPlainObject(where)) throw new ClientFilterError()
  const known = columns(model)
  const out: Where = {}
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue // "not set", as Prisma reads it
    if (COMBINATORS.includes(key)) {
      out[key] = Array.isArray(value)
        ? value.map((part) => walk(model, part, rules))
        : walk(model, value, rules)
    } else if (known.has(key)) {
      out[key] = value // a column's own filter cannot reach another row
    } else if (Object.prototype.hasOwnProperty.call(rules, key)) {
      out[key] = rules[key]!(value)
    } else {
      throw new ClientFilterError()
    }
  }
  return out
}

// `{ some: … }`, `{ none: … }` or `{ every: … }`: exactly one of the allowed quantifiers
function quantified(filter: unknown, allowed: string[]): [string, unknown] {
  if (!isPlainObject(filter)) throw new ClientFilterError()
  const entries = Object.entries(filter)
  if (entries.length !== 1 || !allowed.includes(entries[0]![0])) throw new ClientFilterError()
  return entries[0]!
}

const DREAM_RULES: Rules = {
  // the symbols on the caller's own dreams, by the symbols' own columns: no way on from there
  symbols: (filter) => {
    const [quantifier, inner] = quantified(filter, ["some", "none", "every"])
    return { [quantifier]: walk("Symbol", inner, {}) }
  },
}

const symbolRules = (userId: number): Rules => ({
  // "related to" is only ever asked about the caller: the content sent is not even looked at
  relatedTo: (filter) => {
    const [quantifier] = quantified(filter, ["some", "none"])
    return { [quantifier]: { id: userId } }
  },
})

const sent = (where: unknown) => (where === undefined || where === null ? {} : where)

export function dreamWhere(where: unknown): Prisma.DreamWhereInput {
  return walk("Dream", sent(where), DREAM_RULES)
}

export function symbolWhere(where: unknown, userId: number): Prisma.SymbolWhereInput {
  return walk("Symbol", sent(where), symbolRules(userId))
}

export function sleepingTimeWhere(where: unknown): Prisma.SleepingTimeWhereInput {
  return walk("SleepingTime", sent(where), {})
}

// By the model's own columns only: ordering by a relation (its columns or its count) would sort
// the caller's rows by something that is not theirs.
export function clientOrderBy<T>(model: Model, orderBy: T): T {
  if (orderBy === undefined || orderBy === null) return orderBy
  const known = columns(model)
  for (const part of Array.isArray(orderBy) ? orderBy : [orderBy]) {
    if (!isPlainObject(part)) throw new ClientFilterError()
    for (const [key, direction] of Object.entries(part)) {
      if (!known.has(key) || (direction !== "asc" && direction !== "desc")) {
        throw new ClientFilterError()
      }
    }
  }
  return orderBy
}
