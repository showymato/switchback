import type { StaffRole } from "@/db/schema";
import { requirePartnerPage, STAFF_ROLES } from "@/server/partnerAccess";
import { listPartnerTeam } from "@/server/queries/partners";
import { ActionButton } from "@/components/forms/ActionButton";
import { InviteForm, RoleSelect } from "@/components/partner/TeamForms";
import { EmptyState, PageHeader, Panel, Row } from "@/components/dashboard/ui";
import { updateStaffAction } from "@/server/actions/partner";

const ROLES = (Object.keys(STAFF_ROLES) as StaffRole[]).map((value) => ({ value, ...STAFF_ROLES[value] }));

export default async function PartnerTeamPage() {
  const { partner } = await requirePartnerPage("team");
  const team = await listPartnerTeam(partner.id);
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Business" title="Team" description="Give each person their own sign-in. Only you, the owner, can see this page." />
      <div className="space-y-1">
        {team.length === 0 ? (
          <EmptyState title="Just you so far" body="Invite someone below." />
        ) : (
          <Panel title="Staff" bodyClassName="p-0">
            {team.map((m) => (
              <Row
                key={m.id}
                title={m.fullName}
                meta={m.email}
                aside={
                  <>
                    <RoleSelect memberId={m.id} name={m.fullName} role={m.role} roles={ROLES} />
                    <ActionButton action={updateStaffAction.bind(null, m.id, "remove")} variant="destructive" success="Access removed" confirm={{ title: `Remove ${m.fullName}?`, body: "They are signed out everywhere and can’t sign in again. What they recorded stays.", label: "Remove access" }}>
                      Remove
                    </ActionButton>
                  </>
                }
              />
            ))}
          </Panel>
        )}
        <Panel title="Invite someone">
          <InviteForm roles={ROLES} />
        </Panel>
      </div>
    </div>
  );
}
