import Link from "next/link";
import { requirePartnerPage } from "@/server/partnerAccess";
import { getFleetCalendar, listPartnerVehicles } from "@/server/queries/partners";
import { formatDateTimeIst, titleCase, toDatetimeInputValue } from "@/lib/format";
import { todayIst } from "@/lib/dates";
import { parseIst } from "@/lib/search";
import { cn } from "@/lib/utils";
import { BlockForm } from "@/components/partner/BlockForm";
import { ActionButton } from "@/components/forms/ActionButton";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, Row } from "@/components/dashboard/ui";
import { removeBlockAction } from "@/server/actions/partner";

const DAYS = 14;
const DAY_MS = 86_400_000;
const isoDay = (d: Date) => toDatetimeInputValue(d).slice(0, 10);

export default async function PartnerCalendarPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { partner } = await requirePartnerPage("fleet");
  const wanted = (await searchParams).from;
  const start = (wanted && /^\d{4}-\d{2}-\d{2}$/.test(wanted) && parseIst(`${wanted}T00:00`)) || parseIst(`${todayIst()}T00:00`)!;
  const end = new Date(start.getTime() + DAYS * DAY_MS);
  const [fleet, calendar] = await Promise.all([listPartnerVehicles(partner.id), getFleetCalendar(partner.id, start, end)]);
  const cars = fleet.filter((f) => f.vehicle.status !== "archived").map((f) => f.vehicle);
  const name = (id: string) => {
    const v = cars.find((c) => c.id === id);
    return v ? `${v.make} ${v.model} (${v.registrationNumber})` : "Archived vehicle";
  };
  const days = Array.from({ length: DAYS }, (_, i) => new Date(start.getTime() + i * DAY_MS));

  if (cars.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Fleet" title="Calendar" />
        <EmptyState title="No vehicles yet" body="Add a vehicle to see its bookings here." action={<Button render={<Link href="/partner/vehicles/new" />} nativeButton={false}>Add vehicle</Button>} />
      </>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Fleet"
        title="Calendar"
        description="Block a vehicle whenever you rent it outside GOibex, so nobody books it twice."
        actions={
          <>
            <Button render={<Link href={`?from=${isoDay(new Date(start.getTime() - DAYS * DAY_MS))}`} />} nativeButton={false} variant="outline">Earlier</Button>
            <Button render={<Link href={`?from=${isoDay(end)}`} />} nativeButton={false} variant="outline">Later</Button>
          </>
        }
      />
      <div className="space-y-1">
        <Panel title={`${formatDay(start)} to ${formatDay(days[DAYS - 1])}`} bodyClassName="p-0">
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Fleet calendar, scrolls sideways">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 bg-card px-4 py-3 text-left font-medium">Vehicle</th>
                  {days.map((d) => (
                    <th key={+d} scope="col" className="px-1 py-3 text-center font-normal text-muted-foreground">
                      {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(d)}
                      <br />
                      <span className="tabular-nums text-foreground">{isoDay(d).slice(8)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cars.map((v) => (
                  <tr key={v.id} className="border-t border-border">
                    <th scope="row" className="sticky left-0 z-10 max-w-44 bg-card px-4 py-3 text-left font-medium">
                      {v.make} {v.model}
                      <span className="block font-normal text-muted-foreground">{v.registrationNumber}</span>
                    </th>
                    {days.map((d) => {
                      const overlaps = (x: { vehicleId: string; startsAt: Date; endsAt: Date }) => x.vehicleId === v.id && x.startsAt < new Date(d.getTime() + DAY_MS) && x.endsAt > d;
                      const booking = calendar.bookings.find(overlaps);
                      const block = calendar.blocks.find(overlaps);
                      return (
                        <td key={+d} className="h-12 p-0.5">
                          {booking ? (
                            <Link href={`/partner/bookings/${booking.id}`} title={booking.reference} aria-label={`Booking ${booking.reference}`} className="flex h-full items-center justify-center rounded-[3px] bg-alpine text-ivory">B</Link>
                          ) : block ? (
                            <span title={block.reason ?? undefined} className="flex h-full items-center justify-center rounded-[3px] bg-warning-soft text-warning">
                              <span aria-hidden>X</span>
                              <span className="sr-only">Blocked</span>
                            </span>
                          ) : (
                            <span className={cn("flex h-full rounded-[3px] bg-dust/50")}><span className="sr-only">Free</span></span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-3 text-xs text-muted-foreground">B is a GOibex booking. X is a block you added.</p>
        </Panel>
        <Panel title="Block a vehicle">
          <BlockForm vehicles={cars.map((v) => ({ value: v.id, label: name(v.id) }))} now={toDatetimeInputValue(new Date())} />
        </Panel>
        {calendar.blocks.length > 0 && (
          <Panel title="Blocks in these dates" bodyClassName="p-0">
            {calendar.blocks.map((b) => (
              <Row key={b.id} title={name(b.vehicleId)} meta={`${formatDateTimeIst(b.startsAt)} to ${formatDateTimeIst(b.endsAt)}. ${titleCase(b.kind)}: ${b.reason ?? ""}`} aside={<ActionButton action={removeBlockAction.bind(null, b.id)} success="Dates are free again">Remove</ActionButton>} />
            ))}
          </Panel>
        )}
      </div>
    </div>
  );
}

function formatDay(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(d);
}
