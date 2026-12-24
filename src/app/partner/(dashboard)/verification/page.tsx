import { requirePartnerPage } from "@/server/partnerAccess";
import { listPartnerDocuments } from "@/server/queries/partners";
import { getOperations } from "@/server/services/settings";
import { documentRows } from "@/lib/document-rows";
import { DetailGrid, PageHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton } from "@/components/forms/ActionButton";
import { DocumentList } from "@/components/partner/DocumentList";
import { submitApplicationAction } from "@/server/actions/partner";

export default async function VerificationPage() {
  const { partner } = await requirePartnerPage("team");
  const [docs, ops] = await Promise.all([listPartnerDocuments(partner.id), getOperations()]);
  const canSubmit = ["draft", "changes_required", "rejected"].includes(partner.status);

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Business" title="Verification" status={partner.status} description="We review these before your vehicles can go live. Keep them in date: a listing can’t take bookings once a required document has expired." />
      <div className="space-y-1">
        <Panel title="Documents">
          <DocumentList purpose="partner_document" rows={documentRows("partner", ops.requiredPartnerDocuments, docs)} />
          {canSubmit && (
            <div className="mt-6 border-t border-border pt-5">
              <ActionButton action={submitApplicationAction} variant="accent" size="default" success="Application submitted">
                Submit application
              </ActionButton>
            </div>
          )}
        </Panel>
        <Panel title="Business details">
          <DetailGrid
            items={[
              { label: "Business name", value: partner.businessName },
              { label: "Town", value: partner.city },
              { label: "Address", value: partner.addressLine1 },
              { label: "Phone", value: partner.contactPhone },
              { label: "GSTIN", value: partner.gstin ?? "Not provided" },
              { label: "Rental licence number", value: partner.rentalSchemeLicenceNumber ?? "Not provided" },
              { label: "GOibex commission", value: `${partner.commissionBps / 100}% of rental and delivery` },
            ]}
          />
          <p className="mt-5 text-sm text-muted-foreground">To change any of these, open a support request.</p>
        </Panel>
      </div>
    </div>
  );
}
