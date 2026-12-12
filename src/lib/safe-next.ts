/**
 * Post-login destination. Same-site paths only: "//host" and "/\host" are
 * protocol-relative and would send the visitor to another site.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/account"): string {
  return next && /^\/(?![\/\\])/.test(next) ? next : fallback;
}
