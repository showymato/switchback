import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { policyAcceptances, users } from "@/db/schema";
import { POLICY_BY_SLUG } from "@/content/legal";
import { ActionButton } from "@/components/forms/ActionButton";
import { PageHeader, Panel, Row } from "@/components/dashboard/ui";
import { formatDateIst, formatDateTimeIst, titleCase } from "@/lib/format";
import { cancelDeletionRequestAction, requestAccountDeletionAction } from "@/server/actions/profile";

export default async function AccountPrivacyPage() {
  const user = await requireUser();
  const [[row], accepted] = await Promise.all([
    db.select({ deletion: users.deletionRequestedAt }).from(users).where(eq(users.id, user.id)).limit(1),
    db.select().from(policyAcceptances).where(eq(policyAcceptances.userId, user.id)).orderBy(desc(policyAcceptances.createdAt)),
  ]);
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Account" title="Privacy" description={<>What we hold and why is in the <Link href="/privacy" className="underline">privacy policy</Link>.</>} />
      <div className="space-y-1">
        <Panel title="See or correct your data">
          <p className="text-sm text-muted-foreground">
            Change most details on your <Link href="/account/profile" className="underline">profile</Link>. For a copy of your data, or to correct something you can’t edit, <Link href="/account/support?category=privacy_request" className="underline">send a privacy request</Link>.
          </p>
        </Panel>
        <Panel title="What you’ve agreed to" bodyClassName="p-0">
          {accepted.length === 0 && <p className="px-5 pb-5 text-sm text-muted-foreground">Nothing recorded yet.</p>}
          {accepted.map((a) => (
            <Row
              key={a.id}
              title={titleCase(a.context)}
              meta={<span className="whitespace-normal">{formatDateTimeIst(a.createdAt)}. {a.documents.map((d) => `${POLICY_BY_SLUG[d.slug]?.title ?? d.slug} (${d.status === "approved" ? `version ${d.version}` : "draft"})`).join(", ")}</span>}
            />
          ))}
        </Panel>
        <Panel title="Delete your account">
          {row.deletion ? (
            <>
              <p className="mb-4 text-sm">You asked on {formatDateIst(row.deletion)}. We’ll remove your personal details once no rental, refund or dispute is open.</p>
              <ActionButton action={cancelDeletionRequestAction} success="Request withdrawn">Keep my account</ActionButton>
            </>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">We remove your personal details and close the account. Booking and payment records we must keep stay, without your profile.</p>
              <ActionButton action={requestAccountDeletionAction} variant="destructive" success="Deletion requested" confirm={{ title: "Ask us to delete your account?", body: "Open rentals and refunds are finished first. You can withdraw the request until we complete it.", label: "Request deletion" }}>
                Request deletion
              </ActionButton>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
