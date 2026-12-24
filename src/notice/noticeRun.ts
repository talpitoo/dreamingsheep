// Who gets a notice, in which order, and the record that keeps anyone from getting it twice.
// No database, no mail and no file in here: the script (scripts/send-notice.ts) hands those in,
// and the tests hand in stand-ins.

export type Account = {
  id: number
  email: string
  verified: boolean
  role: string
  lastSeen: Date
}

export type Recipient = Pick<Account, "id" | "email" | "lastSeen">

type Entry = { state: "sending" | "sent" | "failed"; at: string; why?: string }

// Kept next to the notice's file, by user id only: never an address.
export type NoticeRecord = {
  subject: string
  // a fingerprint of the notice's file when its first mail went out
  text: string
  people: Record<string, Entry>
}

// What the script asks the database for. `audience` checks the rows again.
export const NOTICE_AUDIENCE = { verified: true, role: "USER" } as const

// A notice goes to confirmed accounts of ordinary users. Never to an address nobody confirmed
// (the Privacy Policy says so), nor to the demo and admin accounts.
export const audience = (accounts: Account[]): Recipient[] =>
  accounts
    .filter((account) => account.verified === true && account.role === NOTICE_AUDIENCE.role)
    .filter((account) => account.email.trim() !== "")
    .map(({ id, email, lastSeen }) => ({ id, email, lastSeen }))

// Whoever was around most recently first: if a run has to stop, they are the ones who got it.
export const lastSeenFirst = (people: Recipient[]): Recipient[] =>
  [...people].sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime() || a.id - b.id)

const plainAddress = (address: string): string => address.trim().toLowerCase()

// The skip list: the addresses of people who asked for no more notices, one a line. A file on
// the server, next to the notice, written by hand. Lines that start with # are notes.
export const parseSkipList = (text: string): Set<string> =>
  new Set(
    text
      .split(/\r?\n/)
      .map(plainAddress)
      .filter((line) => line !== "" && !line.startsWith("#"))
  )

type PlanInput = {
  // in the order they are to be written to
  people: Recipient[]
  record: NoticeRecord
  skip: Set<string>
  // at most this many in one run
  limit?: number
  retryUnconfirmed?: boolean
}

export const planNotice = ({ people, record, skip, limit, retryUnconfirmed }: PlanInput) => {
  const state = (person: Recipient) => record.people[String(person.id)]?.state
  const sent = people.filter((person) => state(person) === "sent")
  // "sending" with no "sent" after it: a run died on this person, or their mail got no answer
  // (`certainlyNotSent`), and the mail may or may not have left. Twice is worse than not at all,
  // so they are left alone unless the run is told to.
  const unconfirmed = retryUnconfirmed ? [] : people.filter((person) => state(person) === "sending")
  const open = people.filter((person) => !sent.includes(person) && !unconfirmed.includes(person))
  const skipped = open.filter((person) => skip.has(plainAddress(person.email)))
  const wanted = open.filter((person) => !skipped.includes(person))
  const toSend = limit === undefined ? wanted : wanted.slice(0, limit)
  return {
    toSend,
    unconfirmed: unconfirmed.map((person) => person.id),
    counts: {
      audience: people.length,
      sent: sent.length,
      unconfirmed: unconfirmed.length,
      skipped: skipped.length,
      toSend: toSend.length,
      left: wanted.length - toSend.length,
    },
  }
}

type Thrown = {
  response?: { status?: unknown }
  status?: unknown
  code?: unknown
  name?: unknown
}
const thrown = (error: unknown): Thrown =>
  typeof error === "object" && error !== null ? (error as Thrown) : {}

// the status a service answered with, wherever the error keeps it
const answeredWith = (error: unknown): number | undefined => {
  const { response, status, code } = thrown(error)
  const found = [response?.status, status, code].find(
    (value) => typeof value === "number" || (typeof value === "string" && /^\d{3}$/.test(value))
  )
  return found === undefined ? undefined : Number(found)
}

// What went wrong, for the record and the screen: the status a service answered with or the
// kind of error. Never its message: a mail service's error can quote the address.
export const describeFailure = (error: unknown): string => {
  const answered = answeredWith(error)
  if (answered !== undefined) return `status ${answered}`
  const { code, name } = thrown(error)
  if (typeof code === "string" && /^[A-Z_]+$/.test(code)) return code
  return typeof name === "string" && /^[A-Za-z]+$/.test(name) ? name : "unknown"
}

// no connection was made: nothing can have left
const NEVER_CONNECTED = ["ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN"]

// Whether a send that threw is known not to have left a mail on its way: the mail service
// answered with a no of its own (a 4xx), or was never reached. Anything else is not known: an
// answer that never came (the connection dropped, a timeout) or a service that stumbled over the
// mail (a 5xx) can be a mail that left all the same.
export const certainlyNotSent = (error: unknown): boolean => {
  const answered = answeredWith(error)
  if (answered !== undefined) return answered >= 400 && answered < 500
  const { code } = thrown(error)
  return typeof code === "string" && NEVER_CONNECTED.includes(code)
}

export const MAX_FAILURES_IN_A_ROW = 3

type RunInput = {
  toSend: Recipient[]
  record: NoticeRecord
  // seconds between two mails
  every: number
  send: (to: Recipient) => Promise<void>
  save: (record: NoticeRecord) => Promise<void> | void
  pause: (seconds: number) => Promise<void>
  now: () => Date
  log: (line: string) => void
  // asked between two mails (Ctrl+C): true ends the run before the next person
  stopAsked?: () => boolean
}

// One mail at a time. The record is written before a mail leaves ("sending") and after
// ("sent" or "failed"), so whatever happens to the run, the next one knows whom not to write to.
// "failed" is for a mail that certainly did not leave, and is tried again by the next run; a
// mail nobody can say that of stays "sending", which the next run reads as "leave alone".
export const runNotice = async (input: RunInput) => {
  const { toSend, record, every, send, save, pause, now, log, stopAsked } = input
  let sent = 0
  let failed = 0
  let unconfirmed = 0
  let inARow = 0
  for (const [index, person] of Array.from(toSend.entries())) {
    if (index > 0) await pause(every)
    if (stopAsked?.()) {
      log("stopping here, as asked: nobody else was written to")
      return { sent, failed, unconfirmed, stopped: true }
    }
    const key = String(person.id)
    const step = `${index + 1}/${toSend.length} user ${person.id}`
    record.people[key] = { state: "sending", at: now().toISOString() }
    await save(record)
    try {
      await send(person)
      record.people[key] = { state: "sent", at: now().toISOString() }
      sent += 1
      inARow = 0
      log(`${step}: sent`)
    } catch (error) {
      const why = describeFailure(error)
      inARow += 1
      if (certainlyNotSent(error)) {
        record.people[key] = { state: "failed", at: now().toISOString(), why }
        failed += 1
        log(`${step}: FAILED (${why})`)
      } else {
        record.people[key] = { state: "sending", at: now().toISOString(), why }
        unconfirmed += 1
        log(`${step}: NOT CONFIRMED (${why}): the mail may or may not have left`)
      }
    }
    await save(record)
    if (inARow >= MAX_FAILURES_IN_A_ROW) {
      log(`${MAX_FAILURES_IN_A_ROW} in a row went wrong: stopping here, nobody else was written to`)
      return { sent, failed, unconfirmed, stopped: true }
    }
  }
  return { sent, failed, unconfirmed, stopped: false }
}
