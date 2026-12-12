/** Centre of Himachal Pradesh. Used only as a map default, never as "your location". */
export const HIMACHAL = { lat: 31.9, lng: 77.2 } as const;

export function parseCoord(value: string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Great-circle distance in km. Straight line, not road distance — always label it as such. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/** Opens the visitor's own maps app with directions to a pickup point. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Decimal degrees → editorial "32.24°N 77.19°E". */
export function formatLatLng(lat: number, lng: number, digits = 2): string {
  return `${Math.abs(lat).toFixed(digits)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lng).toFixed(digits)}°${lng >= 0 ? "E" : "W"}`;
}

/** "Street, Area, Town" without repeating a part the address line already names. */
export function formatAddress(addressLine: string, area: string, town: string): string {
  return [area, town].reduce(
    (line, part) => (line.toLowerCase().includes(part.toLowerCase()) ? line : `${line}, ${part}`),
    addressLine
  );
}
