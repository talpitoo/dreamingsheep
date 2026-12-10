// What the electric sheep answers when a dream or a symbol is sent to it by its own button.
// Nothing of it is stored on the server: the answer goes to the browser tab that asked, and stays
// there (issue #49). Shared by server and client: types only.

// why there is no answer: the dream or symbol was too little to read, the day's limit is
// reached, the model declined, or it could not be reached
export type SheepSilence = "thin" | "limit" | "declined" | "unavailable"

// what was left out of the request, if anything
export type ReadingPartial = { cutText?: true; skippedDreams?: number }

export type InterpretResult =
  | { ok: true; text: string; partial: ReadingPartial | null }
  | { ok: false; reason: SheepSilence }
