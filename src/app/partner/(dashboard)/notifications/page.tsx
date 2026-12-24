import { NotificationList } from "@/components/account/NotificationList";
import { requirePartnerPage } from "@/server/partnerAccess";

export default async function PartnerNotificationsPage() {
  const { user } = await requirePartnerPage();
  return <NotificationList userId={user.id} />;
}
