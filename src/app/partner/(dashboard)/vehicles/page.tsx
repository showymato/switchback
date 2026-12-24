import Link from "next/link";
import { requirePartnerPage } from "@/server/partnerAccess";
import { listPartnerVehicles } from "@/server/queries/partners";
import { Button } from "@/components/ui/button";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { formatPaise, titleCase } from "@/lib/format";
import { Reveal } from "@/components/motion/Reveal";
import { EmptyState, PageHeader, StatusBadge } from "@/components/dashboard/ui";

export default async function PartnerVehiclesPage() {
  const { partner } = await requirePartnerPage("fleet");

  const items = await listPartnerVehicles(partner.id);

  return (
    <div>
      <PageHeader
        eyebrow={`${items.length} in fleet`}
        title="My vehicles"
        description="Open a vehicle to add photos and documents, change its price or pause it."
        actions={
          <Button render={<Link href="/partner/vehicles/new" />} nativeButton={false} variant="accent">
            Add vehicle
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="You haven't added any vehicles yet"
          body="Add your first motorcycle, scooter, car or SUV to start receiving bookings."
          action={
            <Button render={<Link href="/partner/vehicles/new" />} nativeButton={false}>
              Add vehicle
            </Button>
          }
        />
      ) : (
        <div className="grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ vehicle, images }, i) => (
            <Reveal key={vehicle.id} delay={Math.min(i, 5) * 0.04} className="group relative flex flex-col overflow-hidden rounded-[4px] bg-card">
              <div className="relative aspect-[3/2] overflow-hidden bg-dust">
                <VehicleImage
                  fileKey={images[0]?.fileKey}
                  thumbKey={images[0]?.thumbKey}
                  category={vehicle.category}
                  className="h-full w-full object-cover transition-transform duration-1000 ease-[cubic-bezier(.23,1,.32,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute left-2 top-2">
                  <StatusBadge status={vehicle.status === "published" && !vehicle.isListed ? "paused" : vehicle.status} className="bg-white/95 shadow-sm" />
                </div>
                <span className="technical-label absolute right-2 top-2 rounded-[2px] bg-navy/80 px-1.5 py-1 text-white">
                  {titleCase(vehicle.category)}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/partner/vehicles/${vehicle.id}`} className="block truncate font-medium text-foreground after:absolute after:inset-0">
                      {vehicle.make} {vehicle.model}
                    </Link>
                    <div className="technical-label mt-1 text-muted-foreground">
                      {vehicle.registrationNumber} · {vehicle.year}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-heading text-lg leading-none">{formatPaise(vehicle.dailyRatePaise)}</div>
                    <div className="technical-label mt-1 text-muted-foreground">per day</div>
                  </div>
                </div>
                {vehicle.status === "rejected" && vehicle.rejectionReason && (
                  <p className="mt-3 rounded-[3px] bg-danger-soft px-3 py-2 text-sm text-destructive">Needs changes: {vehicle.rejectionReason}</p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  {images.length} {images.length === 1 ? "photo" : "photos"}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
