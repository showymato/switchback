import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getBookingForAdmin } from "@/server/queries/admin";
import { getRentalRecord } from "@/server/queries/partners";
import { adminCancelBookingAction } from "@/server/actions/admin";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { ChargeList, InspectionPanels } from "@/components/booking/RentalRecord";
import { DetailGrid, Line, PageHeader, Panel, PanelLink, StatusBadge } from "@/components/dashboard/ui";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";

const CANCELLABLE = ["pending_checkout", "awaiting_payment", "payment_failed", "confirmed", "cancellation_requested"];

export default async function AdminBookingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "super_admin");
  const { id } = await params;
  const detail = await getBookingForAdmin(id);
  if (!detail) notFound();
  const { booking, vehicle, customer, partner, price, events, payments, refunds } = detail;
  const { inspections, charges, deposit } = await getRentalRecord(booking.id);

  return (
    <div>
      <PageHeader eyebrow={booking.reference} title={`${vehicle.make} ${vehicle.model}`} status={booking.status} description={`${formatDateTimeIst(booking.startsAt)} to ${formatDateTimeIst(booking.endsAt)}`} />
      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-1">
          <Panel title="People">
            <DetailGrid
              items={[
                { label: "Traveller", value: `${customer.fullName}, ${customer.email}` },
                { label: "Driver", value: [booking.driverFullName, booking.driverPhone].filter(Boolean).join(", ") || "Not given" },
                { label: "Partner", value: <PanelLink href={`/admin/partners/${partner.id}`}>{partner.businessName}</PanelLink> },
                { label: "Collection", value: `${titleCase(booking.pickupMethod)}${booking.deliveryAddress ? `: ${booking.deliveryAddress}` : ""}` },
              ]}
            />
          </Panel>
          <InspectionPanels inspections={inspections} />
          {charges.length > 0 && <Panel title="Deposit deductions" action={<PanelLink href="/admin/deposits">Decide</PanelLink>}><ChargeList charges={charges} /></Panel>}
          <Panel title="History">
            <ol className="space-y-3 text-sm">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="font-medium">{titleCase(e.toStatus)}</span>{" "}
                  <span className="text-muted-foreground">{formatDateTimeIst(e.createdAt)}, by {titleCase(e.actorRole)}{e.reason ? `. ${e.reason}` : ""}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-1">
          <Panel title="Money">
            <Line label="Rental" value={formatPaise(price.subtotalPaise)} />
            {price.deliveryChargePaise > 0 && <Line label="Delivery" value={formatPaise(price.deliveryChargePaise)} />}
            <Line label="Deposit" value={formatPaise(price.depositPaise)} />
            <Line label="Total" value={formatPaise(price.totalPayablePaise)} strong />
            <Line label="Commission" value={formatPaise(price.platformCommissionPaise)} />
            {deposit && <p className="mt-3"><StatusBadge status={deposit.status} /></p>}
          </Panel>
          <Panel title="Payments and refunds">
            {payments.length + refunds.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
            {payments.map((p) => <Line key={p.id} label={<>Payment <StatusBadge status={p.status} /></>} value={formatPaise(p.amountPaise)} />)}
            {refunds.map((r) => <Line key={r.id} label={<>{titleCase(r.kind)} refund <StatusBadge status={r.status} /></>} value={formatPaise(r.amountPaise)} />)}
          </Panel>
          {CANCELLABLE.includes(booking.status) && (
            <Panel title="Cancel for the traveller">
              <ReasonButton action={adminCancelBookingAction} fields={{ bookingId: booking.id }} label="Cancel booking" reasonLabel="Reason, shown to both sides" note="They get back everything they paid. This can’t be undone." success="Booking cancelled" variant="destructive" />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
