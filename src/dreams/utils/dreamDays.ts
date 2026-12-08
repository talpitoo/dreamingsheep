import { DateTime } from "luxon"

export type DreamDayDirection = "before" | "after"

// getDreams' params for the one dream nearest to a day, on the far side of it: before its first
// moment, or from the next day's first moment on. Days begin at midnight in the dreamer's zone,
// as on the dreams page's own list (a day around a clock change is 23 or 25 hours long).
export function dreamDayAroundParams(dateIso: string, direction: DreamDayDirection, zone: string) {
  const start = DateTime.fromISO(dateIso, { zone }).startOf("day")
  return direction === "before"
    ? {
        where: { dreamAt: { lt: start.toJSDate() } },
        orderBy: { dreamAt: "desc" as const },
        take: 1,
      }
    : {
        where: { dreamAt: { gte: start.plus({ days: 1 }).toJSDate() } },
        orderBy: { dreamAt: "asc" as const },
        take: 1,
      }
}

// the day (yyyy-MM-dd) a dream belongs to, in the dreamer's zone
export function dreamDayOf(dreamAt: Date, zone: string): string {
  return DateTime.fromJSDate(dreamAt).setZone(zone).toISODate()
}
