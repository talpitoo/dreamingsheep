// A reminder, never a gate: run by .husky/post-checkout (git passes: previous HEAD, new HEAD, and
// 1 for a branch checkout). When a branch has just been created (`git checkout -b`, `git switch -c`,
// `git worktree add -b`, wherever it starts) and the visual baselines are older than the commit it
// starts from, or missing, it says so:
// a baseline taken after the first change of a feature bakes that change into the reference frame
// (test/visual/README.md). Otherwise it says nothing. It never fails a checkout.
//
// The baselines are git-ignored and live in the main checkout, so a worktree looks there too.
// "Older" compares the newest picture's file time with the start commit's date: a re-baseline by
// name refreshes that time without proving the rest current, which is good enough for a reminder.
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

const [, next, branchCheckout] = process.argv.slice(2)

// how long ago a branch's creation still counts as this checkout's (a new worktree checks its
// files out between the two)
const JUST_NOW_S = 60

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim()

function newestPicture(dir) {
  let newest = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) newest = Math.max(newest, newestPicture(full))
    else if (entry.name.endsWith(".png")) newest = Math.max(newest, statSync(full).mtimeMs)
  }
  return newest
}

const day = (ms) => {
  const d = new Date(ms)
  const pad = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

function main() {
  if (branchCheckout !== "1" || !next) return
  const branch = git("branch", "--show-current")
  if (!branch || branch === "main") return
  // just created, by this very checkout: the branch's own log holds its creation, made a moment
  // ago, and nothing since (HEAD's values cannot tell: a new worktree has no previous HEAD, and a
  // switch can stay on the same commit; a branch never committed to keeps its one entry for good)
  const log = git("reflog", "show", "--date=unix", "--format=%gd %gs", `refs/heads/${branch}`)
  const created = /^\S*@\{(\d+)\} branch: Created from /.exec(log)
  if (log.includes("\n") || !created || Date.now() / 1000 - Number(created[1]) > JUST_NOW_S) return

  const mainCheckout = path.dirname(path.resolve(git("rev-parse", "--git-common-dir")))
  const snapshots = path.join(mainCheckout, "test", "visual", "__snapshots__")
  const taken = existsSync(snapshots) ? newestPicture(snapshots) : 0
  const startedAt = Number(git("log", "-1", "--format=%ct", next)) * 1000
  if (taken >= startedAt) return

  const start = `${next.slice(0, 7)} (${day(startedAt)})`
  const status = taken
    ? `Visual baselines: last taken ${day(taken)}, before ${start}, where ${branch} starts.`
    : `Visual baselines: none yet in this folder (they are git-ignored), and ${branch} starts at ${start}.`
  console.log(
    [
      "",
      status,
      "Take them now, before the first change: test/visual/README.md, steps 1 and 2",
      "(a production build, then npm run test:visual:update; VISUAL_SEED_DATE=2023-10-29 on the demo data).",
      "",
    ].join("\n")
  )
}

try {
  main()
} catch {
  // a reminder that cannot work out the answer stays quiet
}
