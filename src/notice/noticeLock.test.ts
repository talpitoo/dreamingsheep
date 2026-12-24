import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { claimRecord } from "./noticeLock"

describe("claimRecord", () => {
  let folder: string
  let lock: string

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), "notice-lock-"))
    lock = path.join(folder, "hello.sent.json.lock")
  })
  afterEach(() => {
    rmSync(folder, { recursive: true, force: true })
  })

  it("gives a record to one run at a time", () => {
    const first = claimRecord(lock, "run 1")
    expect(first).toBeTypeOf("function")
    expect(readFileSync(lock, "utf8")).toBe("run 1")
    // a second run, while the first is still writing
    expect(claimRecord(lock, "run 2")).toBeNull()
    expect(readFileSync(lock, "utf8")).toBe("run 1")
  })

  it("gives it to the next run once the first has let go", () => {
    const first = claimRecord(lock, "run 1")
    first!()
    expect(existsSync(lock)).toBe(false)
    expect(claimRecord(lock, "run 2")).toBeTypeOf("function")
  })

  it("lets go of its own claim only, and once", () => {
    const first = claimRecord(lock, "run 1")
    // someone cleared the way by hand, and another run took the record
    rmSync(lock)
    const second = claimRecord(lock, "run 2")
    first!()
    expect(readFileSync(lock, "utf8")).toBe("run 2")
    second!()
    expect(existsSync(lock)).toBe(false)
    // a third run has it now: the second letting go again changes nothing
    claimRecord(lock, "run 3")
    second!()
    expect(readFileSync(lock, "utf8")).toBe("run 3")
  })

  it("does not take a claim it finds for its own, whatever it says", () => {
    writeFileSync(lock, "run 2")
    expect(claimRecord(lock, "run 2")).toBeNull()
    expect(existsSync(lock)).toBe(true)
  })

  it("says so when the folder is not there, instead of claiming nothing", () => {
    expect(() => claimRecord(path.join(folder, "gone", "x.lock"), "run 1")).toThrow()
  })
})
