"use client";

const MAX_BYTES = 3.8 * 1024 * 1024;
const MAX_EDGE = 2400;

/**
 * Phone photos are often 5–12 MB and the server accepts 4 MB, so they are scaled down in the
 * browser first. Anything the browser can't decode (HEIC outside Safari) gets a clear message.
 */
async function shrink(file: File): Promise<File> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    if (file.size > MAX_BYTES) throw new Error("That PDF is over 4 MB. Please save a smaller copy.");
    return file;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser can’t read that photo. Save it as JPEG and try again.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!blob) throw new Error("We couldn’t prepare that photo. Please try another.");
  return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
}

export async function uploadFile(file: File, fields: Record<string, string>, onProgress: (percent: number) => void): Promise<{ id: string; url: string }> {
  const ready = await shrink(file);
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  body.set("file", ready);

  // fetch() can't report upload progress; XMLHttpRequest can.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.responseType = "json";
    xhr.timeout = 90_000;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.id) resolve(xhr.response);
      else reject(new Error(xhr.response?.error ?? "The upload didn’t work. Please try again."));
    };
    xhr.onerror = () => reject(new Error("The connection dropped. Check your signal and try again."));
    xhr.ontimeout = () => reject(new Error("The upload took too long. Try again with a better connection."));
    xhr.send(body);
  });
}
