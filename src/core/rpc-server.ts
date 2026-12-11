import type { NextApiRequest, NextApiResponse } from "next"
import superjson from "superjson"
import { getSession } from "src/auth/session"
import { serializeError } from "./errors"
import { rpcRegistry } from "./rpc-registry"

// What a request may carry, checked before any endpoint runs. No id, count, page or mood of this
// app is past Number.MAX_SAFE_INTEGER, the largest whole number JavaScript counts exactly, and no
// request of the app holds more than a few thousand values. A request with a larger number in it
// (or an infinite one) is refused, and so is one that holds more than MAX_VALUES values, each
// counted as often as it is reached: superjson lets one object stand in several places of a
// request, even inside itself.
export const MAX_VALUES = 100_000

// Neither error repeats what was sent: every thrown error is logged below.
export class NumberOutOfRangeError extends Error {
  name = "NumberOutOfRangeError"
  statusCode = 400
  constructor(message = "A number in this request is out of range") {
    super(message)
  }
}

export class RequestTooLargeError extends Error {
  name = "RequestTooLargeError"
  statusCode = 413
  constructor(message = "This request holds too many values") {
    super(message)
  }
}

// Walked without recursion, and never further than MAX_VALUES values.
function checkCarried(params: unknown): void {
  const waiting: unknown[] = [params]
  let reached = 1
  while (waiting.length > 0) {
    const value = waiting.pop()
    if (typeof value === "number") {
      if (Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new NumberOutOfRangeError()
    } else if (typeof value === "object" && value !== null && !(value instanceof Date)) {
      const inside =
        value instanceof Map
          ? [...value.keys(), ...value.values()]
          : value instanceof Set
          ? [...value]
          : Object.values(value)
      for (const item of inside) {
        if (++reached > MAX_VALUES) throw new RequestTooLargeError()
        waiting.push(item)
      }
    }
  }
}

export async function handleRpc(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.status(405).end()
    return
  }
  const endpoint = String(req.query.endpoint ?? "")
  const resolverFn = rpcRegistry[endpoint]
  if (!resolverFn) {
    res.status(404).send(
      superjson.stringify({
        error: { name: "NotFoundError", message: `Unknown endpoint: ${endpoint}`, statusCode: 404 },
      })
    )
    return
  }
  try {
    const session = await getSession(req, res)
    const params = req.body == null ? null : superjson.deserialize(req.body)
    checkCarried(params)
    const result = await resolverFn(params, { session })
    res.status(200).send(superjson.stringify({ result: result ?? null }))
  } catch (error) {
    console.log(error) // parity with the old rpcHandler({ onError: console.log })
    const payload = serializeError(error)
    res.status(payload.statusCode).send(superjson.stringify({ error: payload }))
  }
}
