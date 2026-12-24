import { notFound } from "next/navigation";
import { partnerCan, requirePartnerPage } from "@/server/partnerAccess";
import { getPartnerBookingDetail } from "@/server/queries/partners";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";
import { ACCESSORIES } from "@/lib/inspection";
import { InspectionForm } from "@/components/partner/InspectionForm";
import { ChargeList, InspectionPanels } from "@/components/booking/RentalRecord";
import { ActionButton } from "@/components/forms/ActionButton";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { DetailGrid, Line, PageHeader, Panel, StatCard, StatusBadge } from "@/components/dashboard/ui";
import { markNoShowAction, partnerCancelFormAction } from "@/server/actions/partner";

/** The driver's contact and licence details are for the rental, so they disappear once it is over. */
const NEEDS_DRIVER = ["confirmed", "pickup_in_progress", "active", "return_in_progress", "disputed"];

export default async function PartnerBookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { partner, role } = await requirePartnerPage("bookings");
  const detail = await getPartnerBookingDetail(partner.id, id);
  if (!detail) notFound();

  const { booking, vehicle, customer, snapshot, inspections, charges, deposit } = detail;
  const canHandover = partnerCan(role, "handover");
  const showHandover = canHandover && ["confirmed", "pickup_in_progress"].includes(booking.status);
  const showReturn = canHandover && ["active", "return_in_progress"].includes(booking.status);
  const seesDriver = NEEDS_DRIVER.includes(booking.status);
  const accessories = ACCESSORIES.map((a) => ({ key: a.key, label: a.label }));

  return (
    <div>
      <PageHeader eyebrow={`Booking ${booking.reference}`} title={`${vehicle.make} ${vehicle.model}`} status={booking.status} description={`Booked by ${customer.fullName}`} />

      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-1">
          <Panel title="Rental details">
            <DetailGrid
              items={[
                { label: "Pickup", value: formatDateTimeIst(booking.startsAt) },
                { label: "Return", value: formatDateTimeIst(booking.endsAt) },
                { label: "Driver", value: booking.driverFullName },
                { label: "Pickup method", value: booking.pickupMethod === "partner_counter" ? "At your counter" : titleCase(booking.pickupMethod) },
                ...(booking.deliveryAddress ? [{ label: "Deliver to", value: booking.deliveryAddress }] : []),
                ...(seesDriver
                  ? [
                      { label: "Driver phone", value: <a className="underline" href={`tel:${booking.driverPhone}`}>{booking.driverPhone}</a> },
                      { label: "Licence number", value: booking.driverLicenceNumber },
                    ]
                  : []),
              ]}
            />
          </Panel>
          {showHandover && (
            <Panel title="Hand over the vehicle">
              <InspectionForm bookingId={booking.id} type="handover" accessories={accessories} />
            </Panel>
          )}
          {showReturn && (
            <Panel title="Take the vehicle back">
              <InspectionForm bookingId={booking.id} type="return" accessories={accessories} depositLabel={snapshot ? formatPaise(snapshot.depositPaise) : undefined} />
            </Panel>
          )}
          {charges.length > 0 && (
            <Panel title="Deductions">
              <ChargeList charges={charges} />
            </Panel>
          )}
          <InspectionPanels inspections={inspections} />
          {booking.status === "confirmed" && (canHandover || partnerCan(role, "fleet")) && (
            <Panel title="Something wrong?">
              <div className="flex flex-wrap gap-2">
                {canHandover && booking.startsAt < new Date() && (
                  <ActionButton action={markNoShowAction.bind(null, booking.id)} success="Marked as not arrived" confirm={{ title: "Mark as not arrived?", body: "Call the driver first. The booking ends, the deposit is refunded in full and the customer is told.", label: "Mark as not arrived" }}>
                    Customer didn’t arrive
                  </ActionButton>
                )}
                {partnerCan(role, "fleet") && (
                  <ReasonButton action={partnerCancelFormAction} fields={{ bookingId: booking.id }} label="Cancel this booking" reasonLabel="Reason, shown to the customer" note="The customer gets everything back, whatever the time. Only cancel if you can’t provide the vehicle." variant="destructive" success="Booking cancelled" />
                )}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-1">
          {snapshot && partnerCan(role, "finance") && <StatCard label="Your earnings" value={formatPaise(snapshot.partnerPayoutPaise)} hint="After GOibex commission" tone="navy" />}
          {snapshot && (
            <Panel title="Money">
              <Line label="Rental" value={formatPaise(snapshot.subtotalPaise - snapshot.discountPaise)} />
              {snapshot.deliveryChargePaise > 0 && <Line label="Delivery" value={formatPaise(snapshot.deliveryChargePaise)} />}
              <Line label="Refundable deposit" value={formatPaise(snapshot.depositPaise)} />
              {deposit && <Line label="Deposit status" value={<StatusBadge status={deposit.status} />} />}
              <p className="mt-3 text-xs text-muted-foreground">GOibex holds the deposit. Don’t ask the customer for another one.</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
