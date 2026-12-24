import sharp from "sharp";

/** Vercel rejects request bodies over 4.5 MB, so the browser shrinks photos before sending. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export class UploadError extends Error {}

function sniff(buf: Buffer): "image" | "pdf" | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image";
  return null;
}

function check(buf: Buffer) {
  if (buf.length === 0) throw new UploadError("That file is empty.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new UploadError("That file is over 4 MB. Please choose a smaller one.");
  return sniff(buf);
}

/**
 * Decides by the file's contents, not its name. Re-encoding drops everything that is not
 * pixels, including the GPS position phones write into photos.
 */
async function encode(buf: Buffer, width: number, quality: number) {
  try {
    return await sharp(buf, { limitInputPixels: 60_000_000, failOn: "error" })
      .rotate()
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new UploadError("We couldn’t read that photo. Try taking it again or saving it as JPEG.");
  }
}

export async function processListingPhoto(buf: Buffer) {
  if (check(buf) !== "image") throw new UploadError("Please choose a JPEG, PNG or WebP photo.");
  const full = await encode(buf, 1920, 80);
  if (Math.min(full.info.width, full.info.height) < 480) {
    throw new UploadError("That photo is too small. Use one at least 480 pixels on its shorter side.");
  }
  const thumb = await encode(buf, 720, 72);
  return { full: full.data, thumb: thumb.data, width: full.info.width, height: full.info.height };
}

export async function processPrivateFile(buf: Buffer, allowPdf: boolean) {
  const kind = check(buf);
  if (kind === "pdf" && allowPdf) return { data: buf, ext: "pdf" as const, contentType: "application/pdf" };
  if (kind !== "image") throw new UploadError(allowPdf ? "Please choose a PDF or a JPEG, PNG or WebP photo." : "Please choose a JPEG, PNG or WebP photo.");
  return { data: (await encode(buf, 2200, 82)).data, ext: "webp" as const, contentType: "image/webp" };
}
