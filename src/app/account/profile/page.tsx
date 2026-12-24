import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db";
import { customerProfiles, users } from "@/db/schema";
import { PasswordForm, ProfileForm } from "@/components/account/ProfileForm";
import { ActionButton } from "@/components/forms/ActionButton";
import { PageHeader, Panel, StatusBadge } from "@/components/dashboard/ui";
import { logOutEverywhereAction, resendVerificationAction } from "@/server/actions/auth";

export default async function ProfilePage() {
  const user = await requireUser();
  const [[row], [profile]] = await Promise.all([
    db.select().from(users).where(eq(users.id, user.id)).limit(1),
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.id)).limit(1),
  ]);

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Account" title="Profile and security" description="A rental partner sees your details only for bookings you make with them." />
      <div className="space-y-1">
        <Panel title="Email">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="break-all">{row.email}</span>
            <StatusBadge status={row.emailVerifiedAt ? "confirmed" : "pending"} />
            {!row.emailVerifiedAt && <ActionButton action={resendVerificationAction} success="Confirmation email requested">Send confirmation email</ActionButton>}
          </div>
        </Panel>
        <Panel title="Your details">
          <ProfileForm
            fullName={row.fullName}
            phone={row.phone ?? ""}
            drivingLicenceNumber={profile?.drivingLicenceNumber ?? ""}
            emergencyContactName={profile?.emergencyContactName ?? ""}
            emergencyContactPhone={profile?.emergencyContactPhone ?? ""}
            notificationEmail={profile?.notificationEmail ?? true}
          />
        </Panel>
        <Panel title="Password">
          <PasswordForm />
        </Panel>
        <Panel title="Signed-in devices">
          <p className="mb-4 text-sm text-muted-foreground">Lost a phone or used a shared computer? Sign out everywhere, including here.</p>
          <ActionButton action={logOutEverywhereAction}>Sign out of all devices</ActionButton>
        </Panel>
      </div>
    </div>
  );
}
