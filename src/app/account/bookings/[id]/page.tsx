import { notFound } from "next/navigation";
import Link from "next/link";
import { Navigation, Phone, Ticket } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getBookingForCustomer } from "@/server/queries/bookings";
import { getRentalRecord } from "@/server/queries/partners";
import { getBusiness } from "@/server/services/settings";
import { db } from "@/db";
import { disputes, reviews } from "@/db/schema";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";
import { directionsUrl, formatAddress, parseCoord } from "@/lib/geo";
import { CancelBookingButton } from "@/components/checkout/CancelBookingButton";
import { PrintButton } from "@/components/checkout/PrintButton";
import { AcknowledgeForm, ChargeResponse, DisputeForm, ReviewForm } from "@/components/booking/CustomerForms";
import { DepositTracker } from "@/components/booking/DepositTracker";
import { ChargeList, InspectionPanels } from "@/components/booking/RentalRecord";
import { RefundDeadlines } from "@/components/booking/RefundDeadlines";
import { Button } from "@/components/ui/button";
import { DetailGrid, Line, Notice, PageHeader, Panel, StatusBadge } from "@/components/dashboard/ui";

const CANCELLABLE = ["pending_checkout", "awaiting_payment", "payment_failed", "pending_partner_confirmation", "confirmed"];
const HAS_PASS = ["pending_partner_confirmation", "confirmed", "pickup_in_progress", "active", "return_in_progress"];
const DISPUTABLE = ["confirmed", "pickup_in_progress", "active", "return_in_progress", "completed"];
const UNPAID = ["pending_checkout", "awaiting_payment", "payment_failed", "expired", "draft"];

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const data = await getBookingForCustomer(id, user.id);
  if (!data) notFound();

  const { booking, vehicle, partner, pickupLocation, snapshot, payment, refunds, events } = data;
  const [record, [review], [dispute], business] = await Promise.all([
    getRentalRecord(booking.id),
    db.select().from(reviews).where(eq(reviews.bookingId, booking.id)).limit(1),
    db.select().from(disputes).where(eq(disputes.bookingId, booking.id)).orderBy(desc(disputes.createdAt)).limit(1),
    getBusiness(),
  ]);
  const now = new Date();
  const paid = !UNPAID.includes(booking.status) && payment?.status !== "created" && payment?.status !== "failed";
  const onTrip = ["active", "return_in_progress"].includes(booking.status);
  const upcoming = ["confirmed", "pickup_in_progress"].includes(booking.status);
  const overdue = onTrip && booking.endsAt < now;
  const toAnswer = record.charges.filter((c) => c.reviewStatus === "alleged").length;
  const lat = parseCoord(pickupLocation?.latitude);
  const lng = parseCoord(pickupLocation?.longitude);
  const terms = snapshot?.rentalTerms;
  const helpHref = `/account/support?booking=${booking.id}`;

  return (
    <div>
      <PageHeader
        eyebrow={`Booking ${booking.reference}`}
        title={`${vehicle.make} ${vehicle.model}`}
        status={booking.status}
        description={partner.businessName}
        actions={
          <>
            {UNPAID.slice(0, 3).includes(booking.status) && (
              <Button render={<Link href={`/checkout/${booking.id}`} />} nativeButton={false} variant="accent">Finish payment</Button>
            )}
            {HAS_PASS.includes(booking.status) && (
              <Button render={<Link href={`/account/bookings/${booking.id}/pass`} />} nativeButton={false} variant="accent"><Ticket aria-hidden /> Rental pass</Button>
            )}
            {CANCELLABLE.includes(booking.status) && <CancelBookingButton bookingId={booking.id} />}
          </>
        }
      />

      {payment?.isSandbox && paid && (
        <Notice tone="warning" title="Test booking">The payment was simulated and no money moved. This vehicle isn’t really reserved.</Notice>
      )}
      {toAnswer > 0 && (
        <Notice tone="warning" title="The partner asked for a deduction from your deposit">
          <a href="#deductions" className="underline">Look at the evidence and answer</a>
        </Notice>
      )}
      {overdue && (
        <Notice tone="danger" title="Your return time has passed">
          Call {partner.businessName} now. {terms?.lateFeePerHourPaise ? `After 30 minutes, late return costs ${formatPaise(terms.lateFeePerHourPaise)} for each hour or part of an hour.` : ""}
        </Notice>
      )}

      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-1">
          {(upcoming || onTrip) && (
            <Panel title={onTrip ? "You’re on the road" : "Your pickup"} eyebrow={onTrip ? `Return by ${formatDateTimeIst(booking.endsAt)}` : formatDateTimeIst(booking.startsAt)}>
              <div className="flex flex-wrap gap-2">
                <Button render={<a href={`tel:${partner.contactPhone}`} />} nativeButton={false}><Phone aria-hidden /> Call partner</Button>
                {lat != null && lng != null && (
                  <Button render={<a href={directionsUrl(lat, lng)} target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="outline"><Navigation aria-hidden /> Directions</Button>
                )}
                <Button render={<Link href={`${helpHref}&category=breakdown_or_incident`} />} nativeButton={false} variant="outline">Report a breakdown</Button>
              </div>
              <p className="mt-4 text-sm">
                Accident, injury or danger: call <a href="tel:112" className="font-semibold underline">112</a> first.
                {business.emergencyPhone && <> GOibex emergency line: <a href={`tel:${business.emergencyPhone}`} className="underline">{business.emergencyPhone}</a>.</>}
              </p>
              {upcoming && <p className="mt-3 text-sm text-muted-foreground">Bring the driver’s original licence and a photo ID. Check the pickup photos before you leave. They protect your deposit.</p>}
              {onTrip && <p className="mt-3 text-sm text-muted-foreground">Need more time? Call the partner before your return time, then tell support. An extension only counts once GOibex confirms it.</p>}
            </Panel>
          )}

          <Panel title="Trip details">
            <DetailGrid
              items={[
                { label: "Pickup", value: formatDateTimeIst(booking.startsAt) },
                { label: "Return", value: formatDateTimeIst(booking.endsAt) },
                { label: "Driver", value: booking.driverFullName },
                { label: "How you collect it", value: booking.pickupMethod === "partner_counter" ? "At the partner’s counter" : titleCase(booking.pickupMethod) },
                ...(booking.deliveryAddress ? [{ label: "Delivered to", value: booking.deliveryAddress }] : []),
                ...(pickupLocation ? [{ label: "Counter", value: `${pickupLocation.name}, ${formatAddress(pickupLocation.addressLine, pickupLocation.area, pickupLocation.town)}` }] : []),
                ...(pickupLocation ? [{ label: "Counter hours", value: `${pickupLocation.openingTime.slice(0, 5)} to ${pickupLocation.closingTime.slice(0, 5)}` }] : []),
                ...(pickupLocation?.pickupInstructions ? [{ label: "Finding it", value: pickupLocation.pickupInstructions }] : []),
                ...(snapshot ? [{ label: "Kilometres included", value: snapshot.includedKm == null ? "No limit" : `${snapshot.includedKm} km${snapshot.extraKmRatePaise ? `, then ${formatPaise(snapshot.extraKmRatePaise)} per km` : ""}` }] : []),
                ...(terms?.fuelPolicy ? [{ label: "Fuel", value: terms.fuelPolicy }] : []),
                ...(terms?.usageRestrictions ? [{ label: "Where it can’t go", value: terms.usageRestrictions }] : []),
              ]}
            />
          </Panel>

          {record.charges.length > 0 && (
            <div id="deductions" className="scroll-mt-24">
              <Panel title="Deductions the partner asked for">
                <ChargeList charges={record.charges} footer={(c) => c.reviewStatus === "alleged" && <ChargeResponse bookingId={booking.id} chargeId={c.id} amount={formatPaise(c.amountPaise)} />} />
              </Panel>
            </div>
          )}

          <InspectionPanels inspections={record.inspections} footer={(row) => !row.customerAcknowledgedAt && <AcknowledgeForm bookingId={booking.id} inspectionId={row.id} />} />

          {booking.status === "completed" && (
            <Panel title={review ? "Your review" : "How was it?"}>
              {review && !review.isPublished && <p className="mb-4 text-sm text-muted-foreground">A moderator has hidden this review.</p>}
              <ReviewForm bookingId={booking.id} review={review} />
            </Panel>
          )}

          {dispute && (
            <Panel title="Problem reported" action={<StatusBadge status={dispute.status} />}>
              <p className="whitespace-pre-wrap text-sm">{dispute.summary}</p>
              {dispute.resolutionNotes && <p className="mt-3 text-sm"><strong>Outcome:</strong> {dispute.resolutionNotes}</p>}
            </Panel>
          )}
          {DISPUTABLE.includes(booking.status) && !["open", "investigating"].includes(dispute?.status ?? "") && (
            <Panel title="Something wrong with this rental?">
              <DisputeForm bookingId={booking.id} />
            </Panel>
          )}

          <Panel title="History">
            <ol className="space-y-4">
              {events.map((e) => (
                <li key={e.id} className="text-sm">
                  <StatusBadge status={e.toStatus} /> <span className="text-muted-foreground">{formatDateTimeIst(e.createdAt)}</span>
                  {e.reason && <p className="mt-1 text-muted-foreground">{e.reason}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-1">
          {record.deposit && (
            <Panel title="Your deposit">
              <DepositTracker deposit={record.deposit} charges={record.charges} refunds={refunds} />
            </Panel>
          )}
          {snapshot && (
            <Panel title={paid ? "Receipt" : "Price"} action={paid ? <PrintButton /> : undefined}>
              <Line label="Rental" value={formatPaise(snapshot.subtotalPaise)} />
              {snapshot.deliveryChargePaise > 0 && <Line label="Delivery" value={formatPaise(snapshot.deliveryChargePaise)} />}
              {snapshot.discountPaise > 0 && <Line label="Discount" value={`−${formatPaise(snapshot.discountPaise)}`} />}
              {snapshot.taxPaise > 0 && <Line label="Tax" value={formatPaise(snapshot.taxPaise)} />}
              <Line label="Refundable deposit" value={formatPaise(snapshot.depositPaise)} />
              <Line label={paid ? "Total paid" : "Total"} value={formatPaise(snapshot.totalPayablePaise)} strong />
              {payment && paid && <p className="mt-2 break-all text-xs text-muted-foreground">Payment reference {payment.providerPaymentId ?? payment.providerOrderId}. This is a payment receipt, not a tax invoice.</p>}
              {refunds.length > 0 && (
                <div className="mt-4 border-t border-border pt-3">
                  <h3 className="text-sm font-medium">Refunds</h3>
                  {refunds.map((r) => (
                    <Line key={r.id} label={<StatusBadge status={r.status === "requested" || r.status === "approved" ? "processing" : r.status === "failed" ? "refund_failed" : r.status} />} value={formatPaise(r.amountPaise)} />
                  ))}
                </div>
              )}
            </Panel>
          )}
          {snapshot && booking.status === "confirmed" && booking.startsAt > now && (
            <Panel title="If you cancel">
              <RefundDeadlines policy={snapshot.cancellationPolicy} pickupAt={booking.startsAt} now={now} />
            </Panel>
          )}
          <Panel title="Need help?">
            <p className="text-sm text-muted-foreground">Changing dates or extending is handled by support for now.</p>
            <Link href={helpHref} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline">Contact support about this booking</Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
