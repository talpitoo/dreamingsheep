// A notice to the people with an account: one mail each, by hand, rarely (the Privacy Policy:
// "a notice about a significant change"). Not a newsletter, and no page or endpoint can start it:
// someone runs this on the server.
//
//   npm run notice -- <file>                      a dry run: counts and a preview page
//   npm run notice -- <file> --test-to=<address>  the mail to that address alone
//   npm run notice -- <file> --rehearse           a whole run, without mail
//   npm run notice -- <file> --send               the real thing (asks before it starts)
//
// The notice's text is a plain file kept outside the repository (its format: noticeText.ts).
// Next to it the script keeps <file>.sent.json: who got it, by user id, so a run that stopped
// can be run again and nobody gets a notice twice (one run at a time: <file>.sent.json.lock
// while one is writing). It also reads no-more-notices.txt from the same folder, when there is
// one: the addresses of people who asked for no more.
//
// Who gets it: confirmed accounts with the role USER (`audience`). No address is ever printed
// or written down: the screen and the record say user ids.
import { createHash, randomBytes } from "node:crypto"
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import path from "node:path"
import { createInterface } from "node:readline/promises"
import db from "db"
import { sendRawMessage } from "src/auth/email/sendEmail"
import { renderNotice } from "src/auth/email/templates"
import { NOTICE_USAGE, NoticeArgsError, parseNoticeArgs } from "src/notice/noticeArgs"
import { claimRecord } from "src/notice/noticeLock"
import { buildNoticeMessage } from "src/notice/noticeMessage"
import {
  audience,
  describeFailure,
  lastSeenFirst,
  NOTICE_AUDIENCE,
  parseSkipList,
  planNotice,
  runNotice,
  type NoticeRecord,
} from "src/notice/noticeRun"
import { NoticeFormatError, noticeParts, noticePlain, parseNotice } from "src/notice/noticeText"

const say = (line = "") => console.log(line)

const FROM = process.env.GMAIL_USER_MAIL || "meh@dreamingsheep.net"

const whoGetsNotices = async () => {
  const rows = await db.user.findMany({
    where: NOTICE_AUDIENCE,
    select: {
      id: true,
      email: true,
      verified: true,
      role: true,
      updatedAt: true,
      sessions: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 },
      dreams: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  })
  return lastSeenFirst(
    audience(
      rows.map(({ id, email, verified, role, updatedAt, sessions, dreams }) => ({
        id,
        email,
        verified,
        role,
        // the last sign of life: a session kept alive, a dream written, the account changed
        lastSeen: new Date(
          Math.max(
            updatedAt.getTime(),
            sessions[0]?.updatedAt.getTime() ?? 0,
            dreams[0]?.createdAt.getTime() ?? 0
          )
        ),
      }))
    )
  )
}

const main = async (): Promise<number> => {
  const args = parseNoticeArgs(process.argv.slice(2))
  const file = path.resolve(args.file)
  const source = readFileSync(file, "utf8")
  const notice = parseNotice(source)
  const fingerprint = createHash("sha256").update(source).digest("hex").slice(0, 16)

  const html = renderNotice(noticeParts(notice))
  const plain = noticePlain(notice)
  const message = (to: string) =>
    buildNoticeMessage({
      to,
      from: FROM,
      subject: notice.subject,
      plain,
      html,
      boundary: `sheep-${randomBytes(12).toString("hex")}`,
    })

  const base = file.replace(/\.[^./\\]+$/, "")
  const preview = `${base}.preview.html`
  writeFileSync(preview, html)

  say(`Notice: "${notice.subject}"`)
  say(`Preview: ${preview}`)

  if (args.mode === "test") {
    let failed = 0
    for (const [index, to] of Array.from(args.testTo.entries())) {
      const step = `test mail ${index + 1} of ${args.testTo.length}`
      try {
        await sendRawMessage(message(to))
        say(`${step}: sent`)
      } catch (error) {
        failed += 1
        say(`${step}: FAILED (${describeFailure(error)})`)
      }
    }
    say("Nothing was written down: a test counts for nobody.")
    return failed ? 1 : 0
  }

  const rehearsal = args.mode === "rehearse"
  const recordFile = rehearsal ? `${base}.rehearsal.json` : `${base}.sent.json`
  const readRecord = (): NoticeRecord =>
    existsSync(recordFile)
      ? JSON.parse(readFileSync(recordFile, "utf8"))
      : { subject: notice.subject, text: fingerprint, people: {} }
  const record = readRecord()

  const skipFile = args.skipFile
    ? path.resolve(args.skipFile)
    : path.join(path.dirname(file), "no-more-notices.txt")
  if (args.skipFile && !existsSync(skipFile)) {
    say(`There is no skip list at ${skipFile}.`)
    return 1
  }
  const skip = existsSync(skipFile)
    ? parseSkipList(readFileSync(skipFile, "utf8"))
    : new Set<string>()

  const people = await whoGetsNotices()
  const plan = (from: NoticeRecord) =>
    planNotice({
      people,
      record: from,
      skip,
      limit: args.limit,
      retryUnconfirmed: args.retryUnconfirmed,
    })
  const { toSend, unconfirmed, counts } = plan(record)

  say()
  say(`Accounts that get notices:   ${counts.audience}`)
  say(`  got this one already:      ${counts.sent}`)
  say(`  asked for no more:         ${counts.skipped}`)
  if (counts.unconfirmed) {
    say(`  may or may not have got it: ${counts.unconfirmed} (user ${unconfirmed.join(", ")})`)
    say("    their mail got no answer, or a run died on them; --retry-unconfirmed writes again")
  }
  say(`  to write to in this run:   ${counts.toSend}`)
  if (counts.left) say(`  left for a later run:      ${counts.left}`)
  if (counts.sent && record.text !== fingerprint) {
    say()
    say("Mind: the file changed since the first mails of this notice went out.")
    say("Whoever is written to now gets another text than the people before.")
  }
  say()

  if (args.mode === "dry") {
    say("Nothing was sent. Next: --test-to=<your address>, --rehearse, --send.")
    return 0
  }
  if (toSend.length === 0) {
    say("Nobody is left to write to.")
    return 0
  }

  if (!process.stdin.isTTY) {
    say("This asks before it starts: run it in a terminal you can type in.")
    return 1
  }
  const asking = createInterface({ input: process.stdin, output: process.stdout })
  const phrase = `send ${toSend.length}`
  const minutes = Math.ceil((toSend.length * args.every) / 60)
  const what = rehearsal
    ? `A rehearsal: no mail leaves. ${toSend.length} people, about ${minutes} min.`
    : `This writes to ${toSend.length} people, one every ${args.every} s (about ${minutes} min).`
  const typed = await asking.question(`${what}\nType "${phrase}" to start: `)
  asking.close()
  if (typed.trim() !== phrase) {
    say("Not started.")
    return 0
  }

  // One run at a time for a record (noticeLock.ts). Taken only now: a go that is waited for
  // holds nothing.
  const lockFile = `${recordFile}.lock`
  const letGo = claimRecord(lockFile, `run ${process.pid}, ${new Date().toISOString()}\n`)
  if (!letGo) {
    say("Another run is writing to people from this record: nothing was sent.")
    say(`If none is (one was killed), delete ${lockFile} and start again.`)
    return 1
  }
  try {
    // The record once more, now that no other run can write to it: one that finished while this
    // one waited for its go has written to these people already.
    const current = readRecord()
    const ids = (list: { id: number }[]) => list.map((person) => person.id).join(",")
    if (ids(plan(current).toSend) !== ids(toSend)) {
      say("The record changed while this waited for its go: nothing was sent.")
      say("The same command says who is left.")
      return 1
    }

    let stop = false
    process.on("SIGINT", () => {
      if (stop) {
        letGo()
        process.exit(130)
      }
      stop = true
      say("\nStopping after this mail (Ctrl+C again stops at once).")
    })

    const summary = await runNotice({
      toSend,
      record: current,
      every: args.every,
      send: async (to) => {
        if (!rehearsal) await sendRawMessage(message(to.email))
      },
      // written whole and then put in place, so a record is never half a file
      save: (latest) => {
        writeFileSync(`${recordFile}.tmp`, JSON.stringify(latest, null, 2) + "\n")
        renameSync(`${recordFile}.tmp`, recordFile)
      },
      pause: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
      now: () => new Date(),
      log: say,
      stopAsked: () => stop,
    })

    say()
    const done = rehearsal ? "Rehearsed" : "Sent"
    const notConfirmed = summary.unconfirmed ? `, not confirmed: ${summary.unconfirmed}` : ""
    say(`${done}: ${summary.sent}, failed: ${summary.failed}${notConfirmed}.`)
    if (summary.unconfirmed) {
      say("Not confirmed: the mail got no answer, so it may or may not have left. The next run")
      say("leaves these people alone unless it is told --retry-unconfirmed.")
    }
    say(`The record: ${recordFile}`)
    const open = toSend.length - summary.sent - summary.unconfirmed + counts.left
    if (open) say(`${open} still to write to: the same command goes on where this one stopped.`)
    return summary.failed || summary.unconfirmed || summary.stopped ? 1 : 0
  } finally {
    letGo()
  }
}

main()
  .catch((error) => {
    if (error instanceof NoticeArgsError) {
      say(error.message)
      say()
      say(NOTICE_USAGE)
    } else if (error instanceof NoticeFormatError) {
      say(`The notice's file: ${error.message}.`)
    } else if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      say("There is no such file.")
    } else {
      // never the error itself: a database or mail error can quote an address
      say(`Stopped: ${describeFailure(error)}.`)
    }
    return 1
  })
  .then(async (code) => {
    await db.$disconnect()
    process.exit(code)
  })
