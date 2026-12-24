import { EmptyState, PageHeader, RowList, Row } from "@/components/dashboard/ui";
import { ActionButton } from "@/components/forms/ActionButton";
import { formatDateTimeIst } from "@/lib/format";
import { markNotificationsReadAction } from "@/server/actions/profile";
import { listNotifications } from "@/server/queries/notifications";

export async function NotificationList({ userId }: { userId: string }) {
  const rows = await listNotifications(userId);
  const unread = rows.filter((r) => !r.readAt).length;
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={unread ? `${unread} new` : "All read"} title="Messages" actions={unread > 0 ? <ActionButton action={markNotificationsReadAction}>Mark all as read</ActionButton> : undefined} />
      {rows.length === 0 ? (
        <EmptyState title="Nothing yet" body="Updates about bookings, payments and support appear here." />
      ) : (
        <RowList>
          {rows.map((n) => (
            <Row
              key={n.id}
              href={n.href ?? undefined}
              title={
                <span className={n.readAt ? undefined : "font-semibold"}>
                  {!n.readAt && <span className="sr-only">New: </span>}
                  {n.subject}
                </span>
              }
              meta={<span className="whitespace-normal">{n.body} <span className="text-xs">{formatDateTimeIst(n.createdAt)}</span></span>}
            />
          ))}
        </RowList>
      )}
    </div>
  );
}
