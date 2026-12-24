import { notFound } from "next/navigation";
import { CaseThread } from "@/components/support/SupportViews";
import { requirePartnerPage } from "@/server/partnerAccess";
import { getCase } from "@/server/queries/support";

export default async function PartnerCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requirePartnerPage();
  const detail = await getCase((await params).id, { userId: user.id });
  if (!detail) notFound();
  return <CaseThread detail={detail} />;
}
