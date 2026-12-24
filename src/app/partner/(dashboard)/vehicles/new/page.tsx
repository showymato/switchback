import Link from "next/link";
import { requirePartnerPage } from "@/server/partnerAccess";
import { listPartnerPickupLocations } from "@/server/queries/partners";
import { VehicleForm } from "@/components/partner/VehicleForm";
import { NewPickupLocationForm } from "@/components/partner/NewPickupLocationForm";
import { PageHeader, Panel } from "@/components/dashboard/ui";

export default async function NewVehiclePage() {
  const { partner } = await requirePartnerPage("fleet");
  const locations = await listPartnerPickupLocations(partner.id);

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Fleet" title="Add a vehicle" description="Start with the details. Next you add photos and documents, then submit it for review." />
      {locations.length === 0 ? (
        <Panel title="Add a pickup counter first" eyebrow="Before you start">
          <NewPickupLocationForm />
        </Panel>
      ) : (
        <Panel title="Vehicle details" eyebrow="Step 1 of 3">
          <VehicleForm pickupLocations={locations.map((l) => ({ value: l.id, label: `${l.name} (${l.area})` }))} />
          <p className="mt-4 text-sm text-muted-foreground">
            Need another counter? <Link href="/partner/locations" className="underline">Manage counters</Link>
          </p>
        </Panel>
      )}
    </div>
  );
}
