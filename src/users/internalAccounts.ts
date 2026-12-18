/**
 * The accounts whose visits Google Analytics marks internal: the maintainer's own (maintainer,
 * 2026-12-17: used daily from phones on changing networks, so no IP rule can tell them apart).
 * Named in the server's environment only, `GA_INTERNAL_ACCOUNTS`: a comma-separated list of email
 * addresses in .env.local on the box. Never in the repository, never sent to the browser, which
 * learns one boolean about the account it is logged in as (`getCurrentUser`'s `internal`).
 */
export function isInternalAccount(email: string, list: string | undefined): boolean {
  const wanted = email.trim().toLowerCase()
  if (!wanted || !list) return false
  return list.split(",").some((entry) => entry.trim().toLowerCase() === wanted)
}
