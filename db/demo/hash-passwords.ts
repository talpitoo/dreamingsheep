// Local only: the password hashes of the persona test's three accounts (db/demo/personas.sql), made
// the way signup makes them. Prints "<robin> <luna> <kit>":
//   node_modules/.bin/tsx db/demo/hash-passwords.ts
import { SecurePassword } from "src/auth/secure-password"

async function main() {
  const [robin, luna, kit] = await Promise.all([
    SecurePassword.hash("sheep-robin"),
    SecurePassword.hash("sheep-luna"),
    SecurePassword.hash("sheep-kit"),
  ])
  process.stdout.write(`${robin} ${luna} ${kit}\n`)
}

void main()
