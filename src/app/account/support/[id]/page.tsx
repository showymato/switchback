import { notFound } from "next/navigation";
import { CaseThread } from "@/components/support/SupportViews";
import { requireUser } from "@/lib/auth";
import { getCase } from "@/server/queries/support";

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const detail = await getCase((await params).id, { userId: user.id });
  if (!detail) notFound();
  return <CaseThread detail={detail} />;
}
