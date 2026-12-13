// What the pre-commit hook runs on staged files (.husky/pre-commit).
// The copy checks run whenever a text they watch is staged: copyStamps.test.ts (a card, a policy
// or the consent label changed: read what depends on it, then `npm run copy:stamp`) and
// policyNumbers.test.ts (the limits the Privacy Policy quotes are the code's). A function, so
// lint-staged does not append the staged files to the command.
const COPY_CHECKS =
  "vitest run --config vitest.config.mts src/core/copyStamps.test.ts src/electricSheep/policyNumbers.test.ts"

module.exports = {
  "*.{js,ts,tsx}": ["eslint --fix"],
  "{src/pages/{faq,privacy-policy,terms-of-service}/index.tsx,src/core/{cards.ts,copyStamps.json},src/electricSheep/{copy,prompts,chatPrompt,conversation,journal,view,siteText}.ts}":
    () => COPY_CHECKS,
}
