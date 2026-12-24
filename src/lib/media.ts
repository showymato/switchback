/** Public address of a listing photo. Keys saved before uploads existed may already be full URLs. */
export function mediaUrl(key: string): string {
  return /^(https?:)?\//.test(key) ? key : `/media/${key}`;
}
