import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getPartnerDetailForAdmin } from "@/server/queries/admin";
import { DocumentReview } from "@/components/admin/DocumentReview";
import { ActionButton } from "@/components/forms/ActionButton";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { approvePartnerAction, rejectPartnerAction, requestPartnerChangesAction, suspendPartnerAction } from "@/server/actions/admin";
import { getOperations } from "@/server/services/settings";
import { DetailGrid, EmptyState, PageHeader, Panel, Row, StatusBadge } from "@/components/dashboard/ui";

export default async function AdminPartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "super_admin");
  const { id } = await params;
  const detail = await getPartnerDetailForAdmin(id);
  if (!detail) notFound();
  const { partner, owner, vehicles, documents } = detail;
  const { requiredPartnerDocuments } = await getOperations();
  const fields = { partnerId: partner.id };

  return (
    <div>
      <PageHeader eyebrow="Partner" title={partner.businessName} status={partner.status} description={`${partner.city} · owned by ${owner?.fullName ?? "unknown"}`} />

      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-1">
          <Panel title="Business details" eyebrow="Verification">
            <DetailGrid
              items={[
                { label: "Owner", value: owner?.fullName ?? "—" },
                { label: "Contact", value: `${partner.contactEmail} · ${partner.contactPhone}` },
                { label: "Address", value: `${partner.addressLine1}, ${partner.city}` },
                { label: "GSTIN / PAN", value: `${partner.gstin || "—"} / ${partner.panNumber || "—"}` },
                { label: "Rent-a-vehicle scheme licence", value: partner.rentalSchemeLicenceNumber || "Not provided" },
                { label: "Commission", value: `${(partner.commissionBps / 100).toFixed(1)}%` },
              ]}
            />
          </Panel>

          <Panel title="Documents">
            <DocumentReview docs={documents} owner="partner" required={requiredPartnerDocuments} />
          </Panel>

          {vehicles.length === 0 ? (
            <EmptyState title="No vehicles listed" body="This partner hasn't submitted any vehicles yet." />
          ) : (
            <Panel title="Vehicles" eyebrow={`${vehicles.length} listed`} bodyClassName="p-0" delay={0.05}>
              {vehicles.map((v) => (
                <Row key={v.id} href={`/admin/vehicles/${v.id}`} title={`${v.make} ${v.model}`} aside={<StatusBadge status={v.status} />} />
              ))}
            </Panel>
          )}
        </div>

        <div className="space-y-1">
          {partner.isDemo && <Panel title="Demo business">Its listings never appear on the live site.</Panel>}
          <Panel title="Decision">
            {(partner.rejectionReason || partner.suspensionReason) && (
              <p className="mb-4 text-sm text-muted-foreground">Last reason given: {partner.status === "suspended" ? partner.suspensionReason : partner.rejectionReason}</p>
            )}
            <div className="flex flex-wrap items-start gap-2">
              {partner.status !== "approved" && (
                <ActionButton action={approvePartnerAction.bind(null, partner.id)} variant="default" success="Partner approved" confirm={{ title: `Approve ${partner.businessName}?`, body: "They can then submit vehicles for review. Required documents must already be approved.", label: "Approve" }}>
                  {partner.status === "suspended" ? "Lift suspension" : "Approve"}
                </ActionButton>
              )}
              {["submitted", "under_review", "changes_required"].includes(partner.status) && (
                <>
                  <ReasonButton action={requestPartnerChangesAction} fields={fields} label="Ask for changes" reasonLabel="What should they change?" success="Sent to the partner" />
                  <ReasonButton action={rejectPartnerAction} fields={fields} label="Reject" reasonLabel="Reason, shown to the partner" success="Application rejected" variant="destructive" />
                </>
              )}
              {partner.status === "approved" && (
                <ReasonButton action={suspendPartnerAction} fields={fields} label="Suspend" reasonLabel="Reason, shown to the partner" note="Hides all their vehicles. Confirmed bookings stay in place." success="Partner suspended" variant="destructive" />
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
