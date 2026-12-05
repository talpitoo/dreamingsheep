import { PLACEHOLDER_READING } from "./copy"

type Env = Record<string, string | undefined>

export const API_URL = "https://api.anthropic.com/v1/messages"
export const API_VERSION = "2026-10-21"
export const DEFAULT_MODEL = "claude-haiku-5-5"
export const MAX_TOKENS = 2000
export const TIMEOUT_MS = 30_000
export const PLACEHOLDER_MODEL = "placeholder"

export type SheepPrompt = { system: string; user: string }
export type ProviderAnswer =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: "declined" | "unavailable" }

const UNAVAILABLE: ProviderAnswer = { ok: false, reason: "unavailable" }

export function cannedAnswer(): ProviderAnswer {
  return { ok: true, text: PLACEHOLDER_READING, model: PLACEHOLDER_MODEL }
}

/** Never throws, never logs a prompt, a key or an answer. */
export async function askElectricSheep(
  prompt: SheepPrompt,
  deps: { fetch?: typeof fetch; env?: Env } = {}
): Promise<ProviderAnswer> {
  const env = deps.env ?? process.env
  if (env.ELECTRIC_SHEEP_STUB === "1") return cannedAnswer()
  const key = env.ANTHROPIC_API_KEY
  if (!key) return env.NODE_ENV === "production" ? UNAVAILABLE : cannedAnswer()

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
        max_tokens: MAX_TOKENS,
        system: prompt.system,
        messages: [{ role: "user", content: prompt.user }],
        output_config: { effort: "low" },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = await response.json()
    if (response.status !== 200) return UNAVAILABLE // nothing logged: errors may echo the prompt
    if (body.stop_reason === "refusal") return { ok: false, reason: "declined" }
    if (body.stop_reason !== "end_turn" || !Array.isArray(body.content)) return UNAVAILABLE
    const text = body.content
      .filter((block: any) => block?.type === "text" && typeof block.text === "string")
      .map((block: any) => block.text)
      .join("")
      .trim()
    return text ? { ok: true, text, model } : UNAVAILABLE
  } catch {
    return UNAVAILABLE
  }
}
