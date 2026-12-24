import { readFileSync, rmSync, writeFileSync } from "node:fs"

// One run at a time for a record. A run plans from the record as it read it, so a second run
// started beside the first (another terminal, a go that was left waiting) would read the same
// record and write to the same people. A run therefore claims the record before its first mail:
// a file next to it, made only if there is none yet ("wx": the file system decides, there is no
// moment between looking and taking). Returns what lets go of the claim, or null while another
// run holds it. A run that was killed leaves its claim behind: the next one says so, and a
// person removes the file.
export const claimRecord = (lockFile: string, note: string): (() => void) | null => {
  try {
    writeFileSync(lockFile, note, { flag: "wx" })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return null
    throw error
  }
  let held = true
  return () => {
    if (!held) return
    held = false
    try {
      // its own only: a claim cleared by hand and taken by another run is not this run's to end
      if (readFileSync(lockFile, "utf8") === note) rmSync(lockFile)
    } catch {
      // gone already
    }
  }
}
