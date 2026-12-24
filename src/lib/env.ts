/**
 * True only on the live site. Vercel previews, local builds and tests are not production,
 * so they may use the sandbox payment provider and demo listings.
 */
export function isProduction(): boolean {
  if (process.env.APP_ENV) return process.env.APP_ENV === "production";
  return process.env.VERCEL_ENV === "production";
}

export function appUrl(path = ""): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
