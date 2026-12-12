/**
 * 4×4 capability is shown only when the partner's own listing says so (a "4x4" / "4WD"
 * feature). Being an SUV is not enough — plenty of SUVs are two-wheel drive.
 */
export const FOUR_BY_FOUR_RE = /\b(4\s*[x×]\s*4|4wd|awd|four[\s-]?wheel[\s-]?drive)\b/i;

export function isFourByFour(features: readonly string[] | null | undefined): boolean {
  return Boolean(features?.some((f) => FOUR_BY_FOUR_RE.test(f)));
}

/** Same pattern as SQL (Postgres ARE syntax) for server-side filtering. */
export const FOUR_BY_FOUR_SQL_PATTERN = "(4\\s*[x×]\\s*4|4wd|awd|four[ -]?wheel[ -]?drive)";
