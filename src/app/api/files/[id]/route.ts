import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getFile } from "@/server/services/storage";
import { findReadableFile } from "@/server/services/uploads";

/** The only way to read a private upload. The answer is the same for "missing" and "not yours". */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Please sign in", { status: 401 });
  const access = await findReadableFile((await params).id);
  const body = access && (await getFile(access.file.storageKey));
  if (!access || !body) return new Response("Not found", { status: 404 });
  if (access.isAdmin && access.file.purpose !== "inspection") {
    await db.insert(adminAuditLogs).values({ actorUserId: access.user.id, action: "file.view", targetType: "private_file", targetId: access.file.id, metadata: { purpose: access.file.purpose } });
  }
  return new Response(body, {
    headers: {
      "Content-Type": access.file.contentType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(access.file.originalName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
