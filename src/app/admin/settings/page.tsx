import { requireRole } from "@/lib/auth";
import { saveBusinessAction, saveOperationsAction } from "@/server/actions/admin";
import { getReadiness } from "@/server/services/readiness";
import { getBusiness, getOperations } from "@/server/services/settings";
import { ActionForm, CheckField, Field } from "@/components/forms/ActionForm";
import { PageHeader, Panel, Row } from "@/components/dashboard/ui";
import { documentTypesFor } from "@/lib/documents";

const BUSINESS: { name: string; label: string; hint?: string; type?: string }[] = [
  { name: "legalName", label: "Legal name" },
  { name: "gstin", label: "GSTIN", hint: "Leave blank if not registered." },
  { name: "registeredAddress", label: "Registered address" },
  { name: "operatingAddress", label: "Operating address" },
  { name: "supportEmail", label: "Support email", type: "email" },
  { name: "supportPhone", label: "Support phone" },
  { name: "supportHours", label: "Support hours", hint: "For example: 9 am to 8 pm, every day" },
  { name: "whatsappNumber", label: "WhatsApp", hint: "With country code." },
  { name: "emergencyPhone", label: "Number for breakdowns", hint: "Only if someone answers it." },
  { name: "grievanceName", label: "Grievance officer" },
  { name: "grievanceDesignation", label: "Their designation" },
  { name: "grievanceEmail", label: "Grievance email", type: "email" },
  { name: "grievancePhone", label: "Grievance phone" },
  { name: "instagramUrl", label: "Instagram link" },
  { name: "facebookUrl", label: "Facebook link" },
  { name: "youtubeUrl", label: "YouTube link" },
];

export default async function AdminSettingsPage() {
  const admin = await requireRole("admin", "super_admin");
  const [business, ops, checks] = await Promise.all([getBusiness(), getOperations(), getReadiness()]);
  const open = checks.filter((c) => !c.ok);
  const locked = admin.role !== "super_admin";

  return (
    <div>
      <PageHeader title="Settings and launch" description={locked ? "Only a super admin can change these." : "Blank details stay hidden from visitors. Enter only what is true today."} />
      <div className="space-y-1">
        <Panel title={open.some((c) => c.blocking) ? `${open.filter((c) => c.blocking).length} things to finish before bookings can open` : "Ready for bookings"} bodyClassName="p-0">
          {open.map((c) => <Row key={c.key} title={c.label} meta={c.fix} aside={c.blocking ? <span className="text-xs text-destructive">Required</span> : <span className="text-xs text-muted-foreground">Optional</span>} />)}
          <p className="px-5 py-4 text-sm text-muted-foreground">{checks.length - open.length} of {checks.length} done</p>
        </Panel>

        <Panel title="Business details">
          <ActionForm key={JSON.stringify(business)} action={saveBusinessAction} submit="Save details" success="Details saved" disabled={locked}>
            <div className="grid gap-4 sm:grid-cols-2">
              {BUSINESS.map((f) => <Field key={f.name} {...f} defaultValue={business[f.name as keyof typeof business]} disabled={locked} maxLength={300} />)}
            </div>
          </ActionForm>
        </Panel>

        <Panel title="Bookings and listings">
          <ActionForm key={JSON.stringify(ops)} action={saveOperationsAction} submit="Save" success="Settings saved" disabled={locked}>
            <CheckField name="bookingsEnabled" defaultChecked={ops.bookingsEnabled} disabled={locked}>
              Open bookings on the live site. Every required item above must be done first.
            </CheckField>
            <div className="grid gap-4 sm:grid-cols-5">
              <Field name="holdMinutes" label="Payment hold, minutes" type="number" min={5} max={60} defaultValue={ops.holdMinutes} disabled={locked} />
              {(["motorcycle", "scooter", "car", "suv"] as const).map((c) => (
                <Field key={c} name={`photos_${c}`} label={`Photos per ${c === "suv" ? "SUV" : c}`} type="number" min={1} max={20} defaultValue={ops.photoMinimum[c]} disabled={locked} />
              ))}
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {([["partner", "partnerDocuments", "Required from partners", ops.requiredPartnerDocuments], ["vehicle", "vehicleDocuments", "Required for each vehicle", ops.requiredVehicleDocuments]] as const).map(([owner, name, title, required]) => (
                <fieldset key={owner}>
                  <legend className="text-sm font-medium">{title}</legend>
                  {documentTypesFor(owner).map((d) => <CheckField key={d.value} name={name} value={d.value} defaultChecked={required.includes(d.value)} disabled={locked}>{d.label}</CheckField>)}
                </fieldset>
              ))}
            </div>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
