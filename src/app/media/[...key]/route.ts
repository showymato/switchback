import { getFile } from "@/server/services/storage";

/** Public listing photos. Private uploads live under another prefix and can't be reached here. */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const body = key.startsWith("listing/") ? await getFile(key) : null;
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: {
      "Content-Type": "image/webp",
      // Every upload gets a new name, so a stored copy can never be out of date.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
