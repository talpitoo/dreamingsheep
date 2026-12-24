import { describe, expect, it } from "vitest"
import { NoticeArgsError, parseNoticeArgs } from "./noticeArgs"

describe("parseNoticeArgs", () => {
  it("sends nothing unless told to: a file alone is a dry run", () => {
    expect(parseNoticeArgs(["notice.txt"])).toEqual({
      file: "notice.txt",
      mode: "dry",
      testTo: [],
      every: 5,
      limit: undefined,
      retryUnconfirmed: false,
      skipFile: undefined,
    })
  })

  it("knows the three ways to go further", () => {
    expect(parseNoticeArgs(["n.txt", "--send"]).mode).toBe("send")
    expect(parseNoticeArgs(["--rehearse", "n.txt"]).mode).toBe("rehearse")
    const test = parseNoticeArgs(["n.txt", "--test-to=me@example.com, other@example.com"])
    expect(test.mode).toBe("test")
    expect(test.testTo).toEqual(["me@example.com", "other@example.com"])
  })

  it("takes the pace, a limit, the skip list and the second try", () => {
    const args = parseNoticeArgs([
      "n.txt",
      "--send",
      "--every=12",
      "--limit=10",
      "--skip-file=/home/x/skip.txt",
      "--retry-unconfirmed",
    ])
    expect(args).toMatchObject({
      mode: "send",
      every: 12,
      limit: 10,
      skipFile: "/home/x/skip.txt",
      retryUnconfirmed: true,
    })
  })

  it.each([
    ["no file", []],
    ["two files", ["a.txt", "b.txt"]],
    ["a flag it does not know (a typo must not pass for a dry run)", ["n.txt", "--sned"]],
    ["two ways to go at once", ["n.txt", "--send", "--rehearse"]],
    ["a test and a send at once", ["n.txt", "--send", "--test-to=me@example.com"]],
    ["a test to nobody", ["n.txt", "--test-to="]],
    ["a pace under a second", ["n.txt", "--every=0"]],
    ["a pace that is no number", ["n.txt", "--every=fast"]],
    ["a limit that is no whole number", ["n.txt", "--limit=2.5"]],
    ["a limit of nothing", ["n.txt", "--limit=0"]],
    ["a flag that takes no value, given one", ["n.txt", "--send=yes"]],
  ])("refuses %s", (_, argv) => {
    expect(() => parseNoticeArgs(argv)).toThrow(NoticeArgsError)
  })
})
