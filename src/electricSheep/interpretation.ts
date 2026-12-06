import { z } from "zod"

// The JSON document stored in Dream.interpretation / Symbol.interpretation.
// Shared by server and client: imports zod only, nothing from `db`.

const MessageSchema = z.object({
  role: z.enum(["sheep", "dreamer"]),
  text: z.string().min(1),
  at: z.string(),
})

const PartialSchema = z.object({
  cutText: z.literal(true).optional(),
  skippedDreams: z.number().int().positive().optional(),
})

export const InterpretationSchema = z.object({
  v: z.literal(1),
  model: z.string(),
  messages: z.array(MessageSchema).min(1),
  partial: PartialSchema.optional(),
})

export type Interpretation = z.infer<typeof InterpretationSchema>
export type SheepSilence = "thin" | "limit" | "declined" | "unavailable"
export type InterpretResult =
  | { ok: true; interpretation: Interpretation }
  | { ok: false; reason: SheepSilence }
// what was left out of the request, if anything
export type ReadingPartial = { cutText?: true; skippedDreams?: number }

export function newInterpretation(
  text: string,
  model: string,
  partial?: ReadingPartial | null,
  now: Date = new Date()
): Interpretation {
  const doc: Interpretation = {
    v: 1,
    model,
    messages: [{ role: "sheep", text, at: now.toISOString() }],
  }
  if (partial && (partial.cutText || partial.skippedDreams)) {
    doc.partial = {
      ...(partial.cutText ? { cutText: true as const } : {}),
      ...(partial.skippedDreams ? { skippedDreams: partial.skippedDreams } : {}),
    }
  }
  return doc
}

export function parseInterpretation(value: unknown): Interpretation | null {
  const parsed = InterpretationSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export function interpretationText(value: unknown): string | null {
  const doc = parseInterpretation(value)
  if (!doc) return null
  for (let i = doc.messages.length - 1; i >= 0; i--) {
    const message = doc.messages[i]
    if (message?.role === "sheep") return message.text
  }
  return null
}

export function interpretationPartial(value: unknown): ReadingPartial | null {
  const doc = parseInterpretation(value)
  return doc?.partial ?? null
}

const hasReading = (row: unknown): row is { interpretation: unknown } =>
  typeof row === "object" && row !== null && "interpretation" in row

export function withoutReading<T>(row: T): T {
  return hasReading(row) ? { ...row, interpretation: null } : row
}

export function withoutSymbolReadings<T>(dream: T): T {
  const symbols = (dream as { symbols?: unknown })?.symbols
  if (!Array.isArray(symbols)) return dream
  return { ...dream, symbols: symbols.map(withoutReading) }
}

// A symbol's reading is a digest of its author's dreams: it goes to the author only, even when
// someone else can see the symbol (a built-in, or a relation row from before 54ac57a).
export function readingForAuthorOnly<T extends { authorId: number | null }>(
  symbol: T,
  userId: number
): T {
  return symbol.authorId === userId ? symbol : { ...symbol, interpretation: null }
}
