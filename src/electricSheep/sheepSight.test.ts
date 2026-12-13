import { beforeEach, describe, expect, it, vi } from "vitest"

// The database, stood in for: what matters here is which tables are read, not what they hold
const { db } = vi.hoisted(() => ({
  db: {
    dream: { findMany: vi.fn(), count: vi.fn() },
    symbol: { findMany: vi.fn(), findFirst: vi.fn() },
    user: { findFirst: vi.fn() },
    sleepingTime: { findMany: vi.fn() },
  },
}))
vi.mock("db", async (original) => ({ ...(await original<object>()), default: db }))

import type { SayInput } from "./chatPrompt"
import { sheepSight } from "./sheepSight"

const said: SayInput = {
  text: "how did I sleep?",
  history: [],
  page: null,
  about: null,
  today: "2026-12-13",
  view: null,
  zone: "UTC",
}

const tracking = (trackSleepingTime: boolean) =>
  db.user.findFirst.mockResolvedValue({ advancedCharting: false, trackSleepingTime })

beforeEach(() => {
  vi.clearAllMocks()
  db.dream.findMany.mockResolvedValue([])
  db.symbol.findMany.mockResolvedValue([])
  db.sleepingTime.findMany.mockResolvedValue([
    {
      sleepingAt: new Date("2026-12-12T00:00:00Z"),
      bedtime: new Date("2026-12-12T23:40:00Z"),
      wakeUpTime: new Date("2026-12-12T07:05:00Z"),
    },
  ])
})

describe("sheepSight", () => {
  it("reads no bedtimes while bedtime tracking is off", async () => {
    tracking(false)
    const sight = await sheepSight(7, said)
    expect(db.sleepingTime.findMany).not.toHaveBeenCalled()
    expect(sight.journal).not.toContain("woke up")
  })

  it("reads the caller's own bedtimes, one day more than it lists, while it is on", async () => {
    tracking(true)
    const sight = await sheepSight(7, said)
    expect(db.sleepingTime.findMany).toHaveBeenCalledTimes(1)
    expect(db.sleepingTime.findMany.mock.calls[0]![0]).toMatchObject({
      where: { userId: 7 },
      take: 90,
    })
    expect(sight.journal).toContain("[2026-12-12] woke up 07:05 | bedtime 23:40")
  })
})
