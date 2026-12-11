import { DreamTime, DreamType, Prisma, RecallTime } from "db"
import { ParsedUrlQuery } from "querystring"
import {
  rangeFromQuery,
  resolveRangeBounds,
  type CustomRange,
  type Range,
} from "src/stats/helpers/range"

export interface DreamSearchValues {
  q?: string
  favorite?: string
  time?: DreamTime[]
  mood?: number[]
  recall?: RecallTime[]
  type?: DreamType[]
  symbolIds?: number[]
  // the time range, cut exactly as Stats cuts it; none (or "all") searches the whole journal
  range?: Range
  custom?: CustomRange
}

// Single source of truth for the advanced search semantics, shared by the
// Search page (values from URL params) and the advanced Stats chart (live form values).
export function buildDreamSearchWhere(values: DreamSearchValues): Prisma.DreamWhereInput {
  const bounds = values.range ? resolveRangeBounds(values.range, values.custom) : null
  return {
    AND: [
      {
        OR: [
          {
            title: {
              contains: values.q ? values.q : undefined,
              mode: "insensitive",
            },
          },
          {
            description: {
              contains: values.q ? values.q : undefined,
              mode: "insensitive",
            },
          },
        ],
      },
      ...(values.favorite ? [{ favorite: values.favorite === "TRUE" }] : []),
      ...(values.time && values.time.length > 0 ? [{ time: { in: values.time } }] : []),
      ...(values.mood && values.mood.length > 0 ? [{ mood: { in: values.mood } }] : []),
      ...(values.recall && values.recall.length > 0 ? [{ recall: { in: values.recall } }] : []),
      ...(values.type && values.type.length > 0 ? [{ type: { in: values.type } }] : []),
      ...(values.symbolIds && values.symbolIds.length > 0
        ? [{ symbols: { some: { id: { in: values.symbolIds } } } }]
        : []),
      ...(bounds ? [{ dreamAt: bounds }] : []),
    ],
  }
}

// decodeURI throws URIError on malformed sequences (e.g. a hand-typed "?q=100%"),
// which used to crash the whole search page — fall back to the raw value instead
export function safeDecodeURI(value: string): string {
  try {
    return decodeURI(value)
  } catch (error) {
    return value
  }
}

export function parseDreamSearchQuery(query: ParsedUrlQuery): DreamSearchValues {
  const range = rangeFromQuery(query)
  return {
    ...(range && { range: range.range, ...(range.custom && { custom: range.custom }) }),
    q: query.q ? safeDecodeURI(query.q as string) : undefined,
    favorite: query.favorite ? safeDecodeURI(query.favorite as string) : undefined,
    time: query.time ? (safeDecodeURI(query.time as string).split(",") as DreamTime[]) : [],
    mood: query.mood
      ? (safeDecodeURI(query.mood as string)
          .split(",")
          .map((val) => +val) as number[])
      : [],
    recall: query.recall ? (safeDecodeURI(query.recall as string).split(",") as RecallTime[]) : [],
    type: query.type ? (safeDecodeURI(query.type as string).split(",") as DreamType[]) : [],
    symbolIds: query.symbols
      ? (safeDecodeURI(query.symbols as string)
          .split(",")
          .map((val) => +val) as number[])
      : [],
  }
}
