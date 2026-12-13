import { PLACEHOLDER_READING } from "./copy"

type Env = Record<string, string | undefined>

export const API_URL = "https://api.anthropic.com/v1/messages"
export const API_VERSION = "2026-10-21"
export const DEFAULT_MODEL = "claude-haiku-5-5"
// A backstop, not a length: the model never sees it, the prompt sets how long an answer is, and
// the thinking before the answer counts against it. The largest symbol read used 1,432 tokens at
// effort "medium" (2026-12-09); an answer cut off here would be the "unplugged" shrug.
export const MAX_TOKENS = 4000
export const TIMEOUT_MS = 30_000
// A long ask (a typed message that asks for a closer look, chatPrompt.ts): its notes on every
// dream of a stretch ran the thinking past MAX_TOKENS in 18 to 20 s, one try in two (round 3 of
// the persona run, 2026-12-12: "Compare August with November."). Twice the room, and the time
// that takes; such an answer usually comes in 10 to 20 s.
export const LONG_MAX_TOKENS = 8000
export const LONG_TIMEOUT_MS = 45_000
export const PLACEHOLDER_MODEL = "placeholder"

export type SheepPrompt = { system: string; user: string }
// What a caller may ask for beyond the prompt. `effort`: "medium" unless said otherwise.
// `schema`: a JSON schema the answer has to follow (structured outputs); the answer still comes
// back as text, the JSON as it was written, for the caller to parse and check. `long`: room to
// think it through (LONG_MAX_TOKENS, LONG_TIMEOUT_MS).
export type AskOptions = { effort?: "low" | "medium"; schema?: object; long?: boolean }
export type ProviderAnswer =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: "declined" | "unavailable" }

const UNAVAILABLE: ProviderAnswer = { ok: false, reason: "unavailable" }

export function cannedAnswer(): ProviderAnswer {
  return { ok: true, text: PLACEHOLDER_READING, model: PLACEHOLDER_MODEL }
}

const PLAIN_WORD = /^[\w-]{1,64}$/
const plainWord = (value: unknown) =>
  typeof value === "string" && PLAIN_WORD.test(value) ? value : "?"

type Failure = {
  status?: number
  type?: unknown
  stop_reason?: unknown
  request?: unknown
  error?: unknown
}

// One line per failure; a field left `undefined` does not apply and is left out. Only the status
// and plain words go in: never a message, a body, the prompt, the key or the answer.
function logFailure(failure: Failure): void {
  const fields = (["type", "stop_reason", "request", "error"] as const)
    .filter((name) => failure[name] !== undefined)
    .map((name) => `${name}=${plainWord(failure[name])}`)
  if (failure.status !== undefined) fields.unshift(`status=${failure.status}`)
  console.warn(["[electric-sheep] provider failure", ...fields].join(" "))
}

/**
 * Never throws. A failure logs one line and nothing else:
 * `[electric-sheep] provider failure status=… type=… stop_reason=… request=… error=…` with the
 * HTTP status, the API's error type, the stop reason of a 200 that is no answer, the
 * `request-id` header, or the name of a thrown error (only the fields that apply; a value that
 * is not a plain word is written as `?`). A missing key in production logs `error=no_api_key`.
 * Never a prompt, a key, a response body or an answer. A success, the placeholder and the canned
 * answer log nothing.
 */
export async function askElectricSheep(
  prompt: SheepPrompt,
  deps: { fetch?: typeof fetch; env?: Env } = {},
  options: AskOptions = {}
): Promise<ProviderAnswer> {
  const env = deps.env ?? process.env
  if (env.ELECTRIC_SHEEP_STUB === "1") return cannedAnswer()
  const key = env.ANTHROPIC_API_KEY
  if (!key) {
    if (env.NODE_ENV !== "production") return cannedAnswer()
    logFailure({ error: "no_api_key" }) // the likeliest first-day failure: the key never set
    return UNAVAILABLE
  }

  try {
    const model = env.ELECTRIC_SHEEP_MODEL || DEFAULT_MODEL
    const response = await (deps.fetch ?? fetch)(API_URL, {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": API_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: options.long ? LONG_MAX_TOKENS : MAX_TOKENS,
        system: prompt.system,
        messages: [{ role: "user", content: prompt.user }],
        // "medium" is the model's own default, said out loud: at "low" it rarely thinks before
        // answering and a reading retold more (compared 2026-12-09, numbers in the design spec).
        // It about doubles the wait (4 to 6 s) and thinking counts against max_tokens. A typed
        // message is asked at "low": a short answer and a link, wanted quickly
        output_config: {
          effort: options.effort ?? "medium",
          ...(options.schema && { format: { type: "json_schema", schema: options.schema } }),
        },
      }),
      signal: AbortSignal.timeout(options.long ? LONG_TIMEOUT_MS : TIMEOUT_MS),
    })
    // the fake responses in the tests have no headers
    const request = response.headers?.get?.("request-id") ?? undefined
    if (response.status !== 200) {
      let type: unknown
      try {
        type = (await response.json())?.error?.type ?? undefined // the message may echo the prompt
      } catch {
        // a 5xx from a proxy is often not JSON: its status is still worth a line
      }
      logFailure({ status: response.status, type, request })
      return UNAVAILABLE
    }
    const body = await response.json()
    const text = Array.isArray(body?.content)
      ? body.content
          .filter((block: any) => block?.type === "text" && typeof block.text === "string")
          .map((block: any) => block.text)
          .join("")
          .trim()
      : ""
    if (body?.stop_reason === "end_turn" && text) return { ok: true, text, model }
    logFailure({ status: 200, stop_reason: body?.stop_reason ?? null, request })
    return body?.stop_reason === "refusal" ? { ok: false, reason: "declined" } : UNAVAILABLE
  } catch (error) {
    logFailure({ error: (error as { name?: unknown } | null)?.name ?? null })
    return UNAVAILABLE
  }
}
