// Local only: the password hashes of the persona test's two accounts (db/demo/personas.sql), made
// the way signup makes them. Prints "<robin> <luna>":
//   node_modules/.bin/tsx db/demo/hash-passwords.ts
import { SecurePassword } from "src/auth/secure-password"

async function main() {
  const [robin, luna] = await Promise.all([
    SecurePassword.hash("sheep-robin"),
    SecurePassword.hash("sheep-luna"),
  ])
  process.stdout.write(`${robin} ${luna}\n`)
}

void main()
