import { describe, expect, it } from "vitest"
import {
  audience,
  describeFailure,
  lastSeenFirst,
  parseSkipList,
  planNotice,
  runNotice,
  type Account,
  type NoticeRecord,
  type Recipient,
} from "./noticeRun"

const day = (n: number) => new Date(Date.UTC(2026, 11, n))

const account = (id: number, over: Partial<Account> = {}): Account => ({
  id,
  email: `user${id}@example.com`,
  verified: true,
  role: "USER",
  lastSeen: day(id),
  ...over,
})

const person = (id: number): Recipient => ({
  id,
  email: `user${id}@example.com`,
  lastSeen: day(id),
})

const emptyRecord = (): NoticeRecord => ({ subject: "s", text: "t", people: {} })

describe("audience", () => {
  it("is the confirmed accounts of ordinary users and nobody else", () => {
    const rows = [
      account(1),
      account(2, { verified: false }),
      account(3, { role: "DEMO" }),
      account(4, { role: "ADMIN" }),
      account(5),
    ]
    expect(audience(rows).map((p) => p.id)).toEqual([1, 5])
  })

  it("leaves out an account without an address to write to", () => {
    expect(audience([account(1, { email: "  " })])).toEqual([])
  })
})

describe("lastSeenFirst", () => {
  it("puts whoever was around most recently first, and equal ones by id", () => {
    const people = [person(3), person(9), { ...person(4), lastSeen: day(9) }, person(1)]
    expect(lastSeenFirst(people).map((p) => p.id)).toEqual([4, 9, 3, 1])
  })

  it("does not reorder the list it was given", () => {
    const people = [person(1), person(2)]
    lastSeenFirst(people)
    expect(people.map((p) => p.id)).toEqual([1, 2])
  })
})

describe("parseSkipList", () => {
  it("is one address a line, whatever its capitals; empty lines and # lines do not count", () => {
    const list = parseSkipList(
      "# asked on 2 January\nUser1@Example.com\n\n  user7@example.com  \r\n"
    )
    expect([...list]).toEqual(["user1@example.com", "user7@example.com"])
  })
})

describe("planNotice", () => {
  const people = [person(5), person(4), person(3), person(2), person(1)]
  const plan = (over: Partial<Parameters<typeof planNotice>[0]> = {}) =>
    planNotice({ people, record: emptyRecord(), skip: new Set(), ...over })

  it("sends to everyone the first time", () => {
    const { toSend, counts } = plan()
    expect(toSend.map((p) => p.id)).toEqual([5, 4, 3, 2, 1])
    expect(counts).toEqual({ audience: 5, sent: 0, unconfirmed: 0, skipped: 0, toSend: 5, left: 0 })
  })

  it("never sends again to someone who got it", () => {
    const record = emptyRecord()
    record.people["5"] = { state: "sent", at: "x" }
    record.people["3"] = { state: "sent", at: "x" }
    const { toSend, counts } = plan({ record })
    expect(toSend.map((p) => p.id)).toEqual([4, 2, 1])
    expect(counts.sent).toBe(2)
  })

  it("tries again whoever a send failed for", () => {
    const record = emptyRecord()
    record.people["4"] = { state: "failed", at: "x", why: "status 429" }
    expect(plan({ record }).toSend.map((p) => p.id)).toContain(4)
  })

  it("does not send again to someone a run died on, unless told to", () => {
    // "sending" without a "sent" after it: the mail may or may not have left
    const record = emptyRecord()
    record.people["4"] = { state: "sending", at: "x" }
    const careful = plan({ record })
    expect(careful.toSend.map((p) => p.id)).toEqual([5, 3, 2, 1])
    expect(careful.unconfirmed).toEqual([4])
    expect(careful.counts.unconfirmed).toBe(1)
    const again = plan({ record, retryUnconfirmed: true })
    expect(again.toSend.map((p) => p.id)).toEqual([5, 4, 3, 2, 1])
  })

  it("leaves out whoever asked for no more notices, whatever the capitals of the address", () => {
    const { toSend, counts } = plan({ skip: new Set(["user2@example.com"]) })
    expect(toSend.map((p) => p.id)).toEqual([5, 4, 3, 1])
    expect(counts.skipped).toBe(1)
    const shouting = [{ ...person(2), email: "USER2@Example.com" }]
    expect(plan({ people: shouting, skip: new Set(["user2@example.com"]) }).toSend).toEqual([])
  })

  it("sends to no more than the limit in one run and says how many are left", () => {
    const { toSend, counts } = plan({ limit: 2 })
    expect(toSend.map((p) => p.id)).toEqual([5, 4])
    expect(counts.toSend).toBe(2)
    expect(counts.left).toBe(3)
  })
})

describe("runNotice", () => {
  // a run with stand-ins for the mail, the file and the clock, and everything they were asked
  const stage = (fails: (person: Recipient, attempt: number) => boolean = () => false) => {
    const record = emptyRecord()
    const saved: string[] = []
    const lines: string[] = []
    const pauses: number[] = []
    const attempts: number[] = []
    const run = (toSend: Recipient[]) =>
      runNotice({
        toSend,
        record,
        every: 5,
        send: async (to) => {
          // the record on disk at the moment the mail leaves
          expect(JSON.parse(saved.at(-1) as string).people[to.id].state).toBe("sending")
          attempts.push(to.id)
          if (fails(to, attempts.length)) {
            throw Object.assign(new Error(`could not reach ${to.email}`), { code: 429 })
          }
        },
        save: (current) => {
          saved.push(JSON.stringify(current))
        },
        pause: async (seconds) => {
          pauses.push(seconds)
        },
        now: () => day(24),
        log: (line) => lines.push(line),
      })
    return { record, saved, lines, pauses, attempts, run }
  }

  it("writes down that it is sending before each mail, and that it was sent after", async () => {
    const { record, saved, run } = stage()
    const summary = await run([person(2), person(1)])
    expect(summary).toEqual({ sent: 2, failed: 0, stopped: false })
    expect(record.people).toEqual({
      "2": { state: "sent", at: day(24).toISOString() },
      "1": { state: "sent", at: day(24).toISOString() },
    })
    expect(saved).toHaveLength(4) // sending, sent, sending, sent
  })

  it("waits between two mails, and not after the last", async () => {
    const { pauses, run } = stage()
    await run([person(3), person(2), person(1)])
    expect(pauses).toEqual([5, 5])
  })

  it("writes a failure down without its words and goes on to the next person", async () => {
    const { record, attempts, run } = stage((to) => to.id === 2)
    const summary = await run([person(3), person(2), person(1)])
    expect(summary).toEqual({ sent: 2, failed: 1, stopped: false })
    expect(attempts).toEqual([3, 2, 1])
    expect(record.people["2"]).toEqual({
      state: "failed",
      at: day(24).toISOString(),
      why: "status 429",
    })
  })

  it("stops after three failures in a row: something is wrong with the sending itself", async () => {
    const { record, attempts, run } = stage((to) => to.id <= 4)
    const summary = await run([person(5), person(4), person(3), person(2), person(1)])
    expect(summary).toEqual({ sent: 1, failed: 3, stopped: true })
    expect(attempts).toEqual([5, 4, 3, 2])
    expect(record.people["1"]).toBeUndefined()
  })

  it("starts counting failures anew after a mail that went out", async () => {
    const { run } = stage((to) => to.id % 2 === 0)
    const summary = await run([6, 5, 4, 3, 2, 1].map(person))
    expect(summary).toEqual({ sent: 3, failed: 3, stopped: false })
  })

  it("stops before the next person when asked to, never in the middle of a mail", async () => {
    const record = emptyRecord()
    const attempts: number[] = []
    const summary = await runNotice({
      toSend: [person(3), person(2), person(1)],
      record,
      every: 5,
      send: async (to) => {
        attempts.push(to.id)
      },
      save: () => undefined,
      pause: async () => undefined,
      now: () => day(24),
      log: () => undefined,
      // Ctrl+C while the first mail is on its way
      stopAsked: () => attempts.length >= 1,
    })
    expect(attempts).toEqual([3])
    expect(summary).toEqual({ sent: 1, failed: 0, stopped: true })
    expect(record.people).toEqual({ "3": { state: "sent", at: day(24).toISOString() } })
  })

  it("never puts an address into the record or onto the screen", async () => {
    const { saved, lines, run } = stage((to) => to.id === 2)
    await run([person(3), person(2), person(1)])
    expect(saved.join("\n")).not.toContain("@")
    expect(lines.join("\n")).not.toContain("@")
    expect(lines.length).toBeGreaterThan(0)
  })
})

describe("describeFailure", () => {
  it("is the status a mail service answered with, or the kind of error, never its words", () => {
    const withAddress = (extra: object) =>
      Object.assign(new Error("Invalid To header: user1@example.com"), extra)
    expect(describeFailure(withAddress({ code: 400 }))).toBe("status 400")
    expect(describeFailure(withAddress({ response: { status: 429 } }))).toBe("status 429")
    expect(describeFailure(new TypeError("fetch failed for user1@example.com"))).toBe("TypeError")
    expect(describeFailure("user1@example.com")).toBe("unknown")
  })
})
