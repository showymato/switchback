import { SupportHome } from "@/components/support/SupportViews";
import { requireUser } from "@/lib/auth";
import { bookingOptionsForCustomer, listCasesFor } from "@/server/queries/support";
import { getBusiness } from "@/server/services/settings";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ booking?: string; category?: string }> }) {
  const user = await requireUser();
  const [cases, bookings, business, preset] = await Promise.all([listCasesFor(user.id), bookingOptionsForCustomer(user.id), getBusiness(), searchParams]);
  return <SupportHome cases={cases} bookings={bookings} basePath="/account/support" hours={business.supportHours} emergencyPhone={business.emergencyPhone} preset={preset} />;
}
