import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { isProduction } from "@/lib/env";

/**
 * One private store for everything. Listing photos are published through /media/…, which only
 * serves keys under "listing/"; everything else is reachable only through /api/files/[id].
 */
export class StorageUnavailableError extends Error {
  constructor() {
    super("File storage isn’t connected yet, so uploads are off. Please try again later.");
  }
}

const LOCAL_ROOT = path.join(process.cwd(), ".data", "uploads");
const KEY_RE = /^(listing|private)\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|pdf)$/;

function localPath(key: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  return path.join(/* turbopackIgnore: true */ LOCAL_ROOT, key);
}

const hasBlobStore = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export function storageAvailable() {
  return hasBlobStore() || !isProduction();
}

export function newKey(area: "listing" | "private", folder: string, ext: "webp" | "pdf") {
  return `${area}/${folder}/${crypto.randomUUID()}.${ext}`;
}

export async function putFile(key: string, body: Buffer, contentType: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  if (hasBlobStore()) {
    const { put } = await import("@vercel/blob");
    await put(key, body, { access: "private", contentType, addRandomSuffix: false });
    return;
  }
  if (isProduction()) throw new StorageUnavailableError();
  const file = localPath(key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body);
}

export async function getFile(key: string): Promise<ReadableStream | Uint8Array<ArrayBuffer> | null> {
  if (!KEY_RE.test(key)) return null;
  if (hasBlobStore()) {
    const { get } = await import("@vercel/blob");
    const result = await get(key, { access: "private" });
    return result && result.statusCode === 200 ? result.stream : null;
  }
  try {
    return new Uint8Array(await fs.readFile(localPath(key)));
  } catch {
    return null;
  }
}

export async function deleteFiles(keys: string[]) {
  const valid = keys.filter((k) => KEY_RE.test(k));
  if (valid.length === 0) return;
  if (hasBlobStore()) {
    const { del } = await import("@vercel/blob");
    await del(valid);
    return;
  }
  await Promise.all(valid.map((k) => fs.rm(localPath(k), { force: true })));
}
