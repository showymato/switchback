import type { supportCases } from "@/db/schema";
import type { getCase } from "@/server/queries/support";
import { EmptyState, PageHeader, Panel, Row, StatusBadge } from "@/components/dashboard/ui";
import { formatDateTimeIst, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { NewCaseForm, ReplyForm } from "./SupportForms";

type CaseDetail = NonNullable<Awaited<ReturnType<typeof getCase>>>;

/** Support home for customers and partners: open a request, and the ones already open. */
export function SupportHome({ cases, bookings, basePath, hours, emergencyPhone, preset }: { cases: (typeof supportCases.$inferSelect)[]; bookings: { value: string; label: string }[]; basePath: string; hours: string; emergencyPhone: string; preset?: { booking?: string; category?: string } }) {
  return (
    <div>
      <PageHeader
        eyebrow="Help"
        title="Support"
        description={
          <>
            Accident or danger? Call 112 first.{emergencyPhone && ` For a breakdown, call ${emergencyPhone}.`} {hours && `We answer requests ${hours}.`}
          </>
        }
      />
      <div className="grid gap-1 lg:grid-cols-2">
        <Panel title="Ask for help">
          <NewCaseForm bookings={bookings} preset={preset} />
        </Panel>
        {cases.length === 0 ? (
          <EmptyState title="No requests yet" body="Requests you send, and our replies, appear here." />
        ) : (
          <Panel title="Your requests" bodyClassName="p-0">
            {cases.map((c) => (
              <Row key={c.id} href={`${basePath}/${c.id}`} title={c.subject} meta={`${c.caseNumber}, ${titleCase(c.category)}, updated ${formatDateTimeIst(c.updatedAt)}`} aside={<StatusBadge status={c.status} />} />
            ))}
          </Panel>
        )}
      </div>
    </div>
  );
}

export function CaseMessages({ detail }: { detail: CaseDetail }) {
  const names = new Map(detail.files.map((f) => [f.id, f.name]));
  return (
    <ol className="space-y-5">
      {detail.messages.map(({ message, authorName, authorRole }) => {
        const team = authorRole === "admin" || authorRole === "super_admin";
        return (
          <li key={message.id} className={cn("rounded-[8px] border border-border p-4", team && "bg-dust/50", message.isInternal && "border-dashed border-warning")}>
            <p className="text-xs text-muted-foreground">
              {team ? "GOibex support" : (authorName ?? "Deleted account")}, {formatDateTimeIst(message.createdAt)}
              {message.isInternal && ". Internal note, not shown to the customer"}
            </p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p>
            {message.attachmentFileKeys.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-3 text-sm">
                {message.attachmentFileKeys.map((id) => (
                  <li key={id}>
                    <a href={`/api/files/${id}`} target="_blank" rel="noreferrer" className="underline">{names.get(id) ?? "Attachment"}</a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function CaseThread({ detail }: { detail: CaseDetail }) {
  const { case: c, reference } = detail;
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={c.caseNumber} title={c.subject} status={c.status} description={`${titleCase(c.category)}${reference ? `, booking ${reference}` : ""}`} />
      <div className="space-y-1">
        <Panel title="Messages">
          <CaseMessages detail={detail} />
        </Panel>
        <Panel title={c.status === "resolved" || c.status === "closed" ? "Still need help?" : "Reply"}>
          <ReplyForm caseId={c.id} reopen={c.status === "resolved" || c.status === "closed"} />
        </Panel>
      </div>
    </div>
  );
}
