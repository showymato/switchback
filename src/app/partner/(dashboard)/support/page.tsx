import { SupportHome } from "@/components/support/SupportViews";
import { requirePartnerPage } from "@/server/partnerAccess";
import { bookingOptionsForPartner, listCasesFor } from "@/server/queries/support";
import { getBusiness } from "@/server/services/settings";

export default async function PartnerSupportPage() {
  const { user, partner } = await requirePartnerPage();
  const [cases, bookings, business] = await Promise.all([listCasesFor(user.id), bookingOptionsForPartner(partner.id), getBusiness()]);
  return <SupportHome cases={cases} bookings={bookings} basePath="/partner/support" hours={business.supportHours} emergencyPhone={business.emergencyPhone} />;
}
