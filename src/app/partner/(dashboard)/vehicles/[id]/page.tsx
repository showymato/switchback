import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePartnerPage } from "@/server/partnerAccess";
import { getPartnerVehicle, listPartnerPickupLocations } from "@/server/queries/partners";
import { getOperations, photoMinimumFor } from "@/server/services/settings";
import { documentRows } from "@/lib/document-rows";
import { mediaUrl } from "@/lib/media";
import { Button } from "@/components/ui/button";
import { Notice, PageHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton } from "@/components/forms/ActionButton";
import { DocumentList } from "@/components/partner/DocumentList";
import { PhotoManager } from "@/components/partner/PhotoManager";
import { VehicleForm } from "@/components/partner/VehicleForm";
import { setVehicleStateAction, submitVehicleAction } from "@/server/actions/partner";

const TWO_WHEELER_SHOTS = ["Front", "back", "both sides", "odometer and controls", "seat", "tyres", "accessories", "any existing marks"];
const FOUR_WHEELER_SHOTS = ["Front", "back", "both sides", "dashboard", "front seats", "rear seats", "boot", "tyres", "any existing marks"];

export default async function PartnerVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { partner } = await requirePartnerPage("fleet");
  const detail = await getPartnerVehicle(partner.id, (await params).id);
  if (!detail) notFound();
  const { vehicle, images, documents } = detail;
  const [ops, locations] = await Promise.all([getOperations(), listPartnerPickupLocations(partner.id)]);
  const editable = vehicle.status === "draft" || vehicle.status === "rejected";
  const paused = vehicle.status === "published" && !vehicle.isListed;
  const two = vehicle.category === "motorcycle" || vehicle.category === "scooter";

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={vehicle.registrationNumber}
        title={`${vehicle.make} ${vehicle.model}`}
        status={paused ? "paused" : vehicle.status}
        actions={
          <>
            {vehicle.status === "published" && vehicle.isListed && (
              <Button render={<Link href={`/vehicles/${vehicle.slug}`} />} nativeButton={false} variant="outline" size="sm">
                View listing
              </Button>
            )}
            {vehicle.status === "published" && (
              <ActionButton action={setVehicleStateAction.bind(null, vehicle.id, paused ? "resume" : "pause")} success={paused ? "Listing is live again" : "Listing paused"}>
                {paused ? "Resume listing" : "Pause listing"}
              </ActionButton>
            )}
            {vehicle.status === "archived" ? (
              <ActionButton action={setVehicleStateAction.bind(null, vehicle.id, "restore")} success="Moved back to drafts">Restore</ActionButton>
            ) : (
              vehicle.status !== "suspended" && (
                <ActionButton action={setVehicleStateAction.bind(null, vehicle.id, "archive")} variant="destructive" success="Vehicle archived" confirm={{ title: "Archive this vehicle?", body: "It disappears from GOibex. Its past bookings stay on record, and you can restore it later.", label: "Archive vehicle" }}>
                  Archive
                </ActionButton>
              )
            )}
          </>
        }
      />
      {vehicle.rejectionReason && (vehicle.status === "rejected" || vehicle.status === "suspended") && (
        <Notice tone="danger" title={vehicle.status === "rejected" ? "This vehicle needs changes" : "This vehicle is suspended"}>
          {vehicle.rejectionReason}
        </Notice>
      )}
      <div className="space-y-1">
        <Panel title="Photos" eyebrow="Step 2 of 3">
          <PhotoManager
            vehicleId={vehicle.id}
            minimum={photoMinimumFor(ops, vehicle.category)}
            photos={images.map((i) => ({ id: i.id, url: mediaUrl(i.thumbKey ?? i.fileKey) }))}
            suggestions={two ? TWO_WHEELER_SHOTS : FOUR_WHEELER_SHOTS}
          />
        </Panel>
        <Panel title="Documents" eyebrow="Step 3 of 3">
          <DocumentList purpose="vehicle_document" vehicleId={vehicle.id} rows={documentRows("vehicle", ops.requiredVehicleDocuments, documents)} />
        </Panel>
        {editable && (
          <Panel title="Ready?">
            <p className="mb-4 text-sm text-muted-foreground">We check the photos and documents before the vehicle goes live.</p>
            <ActionButton action={submitVehicleAction.bind(null, vehicle.id)} variant="accent" size="default" success="Submitted for review">
              Submit for review
            </ActionButton>
          </Panel>
        )}
        <Panel title="Details, price and conditions">
          {vehicle.status === "published" && <p className="mb-5 text-sm text-muted-foreground">Changing the category, make, model, year or registration number sends the vehicle back for review.</p>}
          <VehicleForm vehicle={vehicle} pickupLocations={locations.map((l) => ({ value: l.id, label: `${l.name} (${l.area})` }))} />
        </Panel>
      </div>
    </div>
  );
}
