import db from "db"
import { AuthorizationError } from "src/core/errors"

// The opt-in from Settings, checked on every reading: no tick, no request to the model.
// Forgetting a reading never asks for it (switching off must not lock a reading in).
export async function assertElectricSheepOn(userId: number): Promise<{ role: string }> {
  const user = await db.user.findFirst({
    where: { id: userId },
    select: { electricSheep: true, role: true },
  })
  if (!user?.electricSheep) {
    throw new AuthorizationError(
      "the electric sheep is switched off — tick its box in Settings first"
    )
  }
  return { role: user.role }
}
