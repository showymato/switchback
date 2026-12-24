import { requirePartnerPage } from "@/server/partnerAccess";
import { listPartnerPickupLocations } from "@/server/queries/partners";
import { NewPickupLocationForm } from "@/components/partner/NewPickupLocationForm";
import { EmptyState, PageHeader, Panel } from "@/components/dashboard/ui";

export default async function PartnerLocationsPage() {
  const { partner } = await requirePartnerPage("fleet");
  const locations = await listPartnerPickupLocations(partner.id);
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Business" title="Counters" description="Where customers collect and return. Opening hours decide which pickup and return times they can choose." />
      <div className="space-y-1">
        {locations.length === 0 && <EmptyState title="No counters yet" body="Add your first counter below." />}
        {locations.map((l) => (
          <Panel key={l.id} title={l.name} eyebrow={`${l.area}, ${l.town}`}>
            <p className="text-sm text-muted-foreground">
              {l.addressLine}. Open {l.openingTime.slice(0, 5)} to {l.closingTime.slice(0, 5)}. {l.latitude ? "Shown on the map." : "No map pin yet."}
            </p>
            <details className="mt-4">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium underline">Edit counter</summary>
              <div className="pt-4">
                <NewPickupLocationForm location={l} />
              </div>
            </details>
          </Panel>
        ))}
        <Panel title="Add a counter">
          <NewPickupLocationForm />
        </Panel>
      </div>
    </div>
  );
}
