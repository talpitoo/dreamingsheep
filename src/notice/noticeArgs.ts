// What the notice script was asked to do. Without a flag it sends nothing.

export type NoticeArgs = {
  file: string
  // dry: counts and a preview; test: to the addresses named, no record; rehearse: a whole run
  // without mail; send: the real thing
  mode: "dry" | "test" | "rehearse" | "send"
  testTo: string[]
  // seconds between two mails
  every: number
  limit: number | undefined
  retryUnconfirmed: boolean
  skipFile: string | undefined
}

export class NoticeArgsError extends Error {
  name = "NoticeArgsError"
}

export const DEFAULT_SECONDS_BETWEEN_MAILS = 5

export const NOTICE_USAGE = `usage: npm run notice -- <file> [one of the three below] [options]
  (nothing)               a dry run: who would get it, a preview page, nothing sent
  --test-to=<a>[,<b>]     the mail to these addresses only, nothing written down
  --rehearse              everything a send does, but no mail leaves
  --send                  the real thing
options:
  --every=<seconds>       the pause between two mails (${DEFAULT_SECONDS_BETWEEN_MAILS})
  --limit=<n>             at most n people in this run
  --skip-file=<path>      who asked for no more (default: no-more-notices.txt next to the file)
  --retry-unconfirmed     write again to those an earlier run died on`

const wholeNumber = (value: string, flag: string, least: number): number => {
  if (!/^\d+$/.test(value) || Number(value) < least) {
    throw new NoticeArgsError(`${flag} takes a whole number, ${least} or more`)
  }
  return Number(value)
}

export const parseNoticeArgs = (argv: string[]): NoticeArgs => {
  const files: string[] = []
  const modes: NoticeArgs["mode"][] = []
  let testTo: string[] = []
  let every = DEFAULT_SECONDS_BETWEEN_MAILS
  let limit: number | undefined
  let retryUnconfirmed = false
  let skipFile: string | undefined

  for (const arg of argv) {
    if (!arg.startsWith("--")) {
      files.push(arg)
      continue
    }
    const cut = arg.indexOf("=")
    const flag = cut < 0 ? arg : arg.slice(0, cut)
    const value = cut < 0 ? undefined : arg.slice(cut + 1)
    const bare = () => {
      if (value !== undefined) throw new NoticeArgsError(`${flag} takes no value`)
    }
    const valued = (): string => {
      if (!value) throw new NoticeArgsError(`${flag} needs a value: ${flag}=...`)
      return value
    }
    if (flag === "--send") {
      bare()
      modes.push("send")
    } else if (flag === "--rehearse") {
      bare()
      modes.push("rehearse")
    } else if (flag === "--test-to") {
      testTo = valued()
        .split(",")
        .map((address) => address.trim())
        .filter(Boolean)
      if (testTo.length === 0) throw new NoticeArgsError("--test-to needs an address")
      modes.push("test")
    } else if (flag === "--every") {
      every = wholeNumber(valued(), flag, 1)
    } else if (flag === "--limit") {
      limit = wholeNumber(valued(), flag, 1)
    } else if (flag === "--skip-file") {
      skipFile = valued()
    } else if (flag === "--retry-unconfirmed") {
      bare()
      retryUnconfirmed = true
    } else {
      throw new NoticeArgsError(`${flag} is not something this script knows`)
    }
  }

  if (files.length !== 1) throw new NoticeArgsError("Name one file: the notice's text")
  if (modes.length > 1) throw new NoticeArgsError(`One at a time: --${modes.join(" or --")}`)
  return {
    file: files[0] as string,
    mode: modes[0] ?? "dry",
    testTo,
    every,
    limit,
    retryUnconfirmed,
    skipFile,
  }
}
