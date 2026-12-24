import { NotificationList } from "@/components/account/NotificationList";
import { requireUser } from "@/lib/auth";

export default async function AccountNotificationsPage() {
  const user = await requireUser();
  return <NotificationList userId={user.id} />;
}
