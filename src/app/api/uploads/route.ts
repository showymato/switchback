import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/origin";
import { attempt } from "@/server/actions/shared";
import { deleteListingPhoto, handleUpload } from "@/server/services/uploads";

async function guarded<T>(request: Request, body: () => Promise<T>) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const result = await attempt(body);
  return result.ok ? NextResponse.json(result.data ?? {}) : NextResponse.json({ error: result.error }, { status: 422 });
}

export function POST(request: Request) {
  return guarded(request, async () => handleUpload(await request.formData()));
}

export function DELETE(request: Request) {
  return guarded(request, () => deleteListingPhoto(new URL(request.url).searchParams.get("photo")));
}
