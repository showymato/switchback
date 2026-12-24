import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getVehicleDetailForAdmin } from "@/server/queries/admin";
import { db } from "@/db";
import { DocumentReview } from "@/components/admin/DocumentReview";
import { ActionButton } from "@/components/forms/ActionButton";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { approveVehicleAction, rejectVehicleAction, suspendVehicleAction } from "@/server/actions/admin";
import { listingBlocker } from "@/server/services/inventory";
import { getOperations } from "@/server/services/settings";
import { formatPaise, titleCase } from "@/lib/format";
import { DetailGrid, PageHeader, Panel, StatusBadge } from "@/components/dashboard/ui";

export default async function AdminVehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "super_admin");
  const { id } = await params;
  const detail = await getVehicleDetailForAdmin(id);
  if (!detail) notFound();
  const { vehicle, partner, images, documents } = detail;
  const [{ requiredVehicleDocuments }, blocker] = await Promise.all([getOperations(), listingBlocker(db, vehicle)]);
  const inReview = ["submitted", "under_review", "suspended"].includes(vehicle.status);
  const fields = { vehicleId: vehicle.id };

  return (
    <div>
      <PageHeader
        eyebrow={`Vehicle · ${vehicle.registrationNumber}`}
        title={`${vehicle.make} ${vehicle.model}`}
        status={vehicle.status}
        description={
          <Link href={`/admin/partners/${partner.id}`} className="inline-flex items-center gap-2 hover:text-orange">
            {partner.businessName} <StatusBadge status={partner.status} />
          </Link>
        }
      />

      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-1">
        <Panel title={`Photos (${images.length})`}>
          {images.length === 0 ? (
            <p className="text-sm text-muted-foreground">No photos uploaded.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {images.map((img, i) => (
                <li key={img.id} className="aspect-[4/3] overflow-hidden rounded-[6px] bg-dust">
                  <VehicleImage fileKey={img.fileKey} thumbKey={img.thumbKey} alt={`Photo ${i + 1}`} sizes="240px" category={vehicle.category} caption={false} className="size-full object-cover" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Documents">
          <DocumentReview docs={documents} owner="vehicle" required={requiredVehicleDocuments} />
        </Panel>
        <Panel title="Listing">
          <DetailGrid
            items={[
              { label: "Registration", value: vehicle.registrationNumber },
              { label: "Category", value: titleCase(vehicle.category) },
              { label: "Daily rate", value: formatPaise(vehicle.dailyRatePaise) },
              { label: "Deposit", value: formatPaise(vehicle.securityDepositPaise) },
              { label: "Included distance", value: vehicle.includedKmPerDay == null ? "No limit" : `${vehicle.includedKmPerDay} km a day` },
              { label: "Late return", value: vehicle.lateFeePerHourPaise ? `${formatPaise(vehicle.lateFeePerHourPaise)} per hour` : "No hourly fee" },
              { label: "Fuel policy", value: vehicle.fuelPolicy || "Not stated" },
              { label: "Restrictions", value: vehicle.usageRestrictions || "None stated" },
            ]}
          />
          {vehicle.description && <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-foreground/85">{vehicle.description}</p>}
        </Panel>
        </div>

        <div className="space-y-1">
          <Panel title="Decision">
            <p className="mb-4 text-sm text-muted-foreground">
              {partner.status !== "approved" ? "Approve the partner first." : blocker ?? "Photos and documents are complete."}
            </p>
            <div className="flex flex-wrap items-start gap-2">
              {inReview && partner.status === "approved" && !blocker && (
                <ActionButton action={approveVehicleAction.bind(null, vehicle.id)} variant="default" success="Vehicle is live" confirm={{ title: "Publish this vehicle?", body: "Travellers will be able to find it. Check that the photos show this vehicle and match its registration.", label: "Publish" }}>
                  Approve and publish
                </ActionButton>
              )}
              {["submitted", "under_review"].includes(vehicle.status) && <ReasonButton action={rejectVehicleAction} fields={fields} label="Send back" reasonLabel="What should the partner fix?" success="Sent back to the partner" />}
              {vehicle.status === "published" && <ReasonButton action={suspendVehicleAction} fields={fields} label="Suspend listing" reasonLabel="Reason, shown to the partner" note="Confirmed bookings stay in place." success="Listing suspended" variant="destructive" />}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
