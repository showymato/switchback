import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supportCases } from "@/db/schema";
import { listAdmins } from "@/server/queries/admin";
import { getCase } from "@/server/queries/support";
import { updateCaseAction } from "@/server/actions/support";
import { CaseMessages } from "@/components/support/SupportViews";
import { ActionForm, CheckField, SelectField, TextField } from "@/components/forms/ActionForm";
import { PageHeader, Panel, PanelLink } from "@/components/dashboard/ui";
import { titleCase } from "@/lib/format";

const options = (values: readonly string[]) => values.map((v) => ({ value: v, label: titleCase(v) }));

export default async function AdminCasePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole("admin", "super_admin");
  const { id } = await params;
  const [detail, admins] = await Promise.all([getCase(id, { userId: admin.id, asAdmin: true }), listAdmins()]);
  if (!detail) notFound();
  const { case: c, reference, ownerName, ownerEmail } = detail;
  return (
    <div>
      <PageHeader eyebrow={c.caseNumber} title={c.subject} status={c.status} description={`${ownerName}, ${ownerEmail}`} actions={c.bookingId ? <PanelLink href={`/admin/bookings/${c.bookingId}`}>Booking {reference}</PanelLink> : undefined} />
      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel title="Messages"><CaseMessages detail={detail} /></Panel>
        <Panel title="Reply or update">
          {/* Remounts after a save so the selects show what was stored. */}
          <ActionForm key={c.updatedAt.toISOString()} action={updateCaseAction} submit="Save" success="Request updated">
            <input type="hidden" name="caseId" value={c.id} />
            <TextField name="body" label="Message (optional)" rows={6} maxLength={5000} />
            <CheckField name="internal">Internal note. Only admins see it.</CheckField>
            <SelectField name="status" label="Status" defaultValue={c.status} options={options(supportCases.status.enumValues)} />
            <SelectField name="priority" label="Priority" defaultValue={c.priority} options={options(supportCases.priority.enumValues)} />
            <SelectField name="assignedToUserId" label="Assigned to" empty="Nobody" defaultValue={c.assignedToUserId ?? ""} options={admins} />
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
