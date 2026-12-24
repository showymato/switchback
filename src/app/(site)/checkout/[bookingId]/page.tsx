import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck, CalendarClock, Check, MapPin } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBookingForCustomer } from "@/server/queries/bookings";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";
import { formatDuration } from "@/lib/search";
import { formatAddress } from "@/lib/geo";
import { RefundDeadlines } from "@/components/booking/RefundDeadlines";
import { CheckoutPanel } from "@/components/checkout/CheckoutPanel";
import { ScrollToTop } from "@/components/checkout/ScrollToTop";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { vehicleImages, type VehicleCategory } from "@/db/schema";
import { db } from "@/db";
import { asc, eq } from "drizzle-orm";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

const STEPS = ["Vehicle & dates", "Driver", "Payment", "Rental pass"];

export default async function CheckoutPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  const user = await requireUser();

  const data = await getBookingForCustomer(bookingId, user.id);
  if (!data) redirect("/account/bookings");

  const { booking, vehicle, partner, pickupLocation, snapshot, payment } = data;
  const [image] = await db
    .select({ fileKey: vehicleImages.fileKey, thumbKey: vehicleImages.thumbKey })
    .from(vehicleImages)
    .where(eq(vehicleImages.vehicleId, vehicle.id))
    .orderBy(asc(vehicleImages.sortOrder))
    .limit(1);

  const confirmed = !["pending_checkout", "awaiting_payment", "payment_failed", "cancelled", "expired", "draft"].includes(booking.status);
  const current = confirmed ? 3 : 2;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <ScrollToTop />
      {/* progress */}
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-3" aria-label="Checkout progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2" aria-current={i === current ? "step" : undefined}>
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full text-[12px] font-semibold",
                i < current ? "bg-alpine text-ivory" : i === current ? "bg-expedition text-asphalt" : "bg-asphalt/[0.07] text-olive-ink"
              )}
            >
              {i < current ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-[13.5px]", i === current ? "font-semibold text-asphalt" : "text-olive-ink")}>{label}</span>
            {i < STEPS.length - 1 && <span aria-hidden className="mx-1 hidden h-px w-8 bg-asphalt/15 sm:block" />}
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-olive-ink">Booking {booking.reference}</p>
          <h1 className="font-display mt-2 text-[clamp(2rem,1.4rem+2.6vw,3.5rem)] text-asphalt">
            {booking.status === "pending_partner_confirmation"
              ? "Paid. Waiting on the partner."
              : confirmed
                ? "Your ride is reserved."
                : "Review and pay."}
          </h1>
        </div>
        <span className="rounded-full bg-asphalt/[0.06] px-3 py-1 text-[13px] text-asphalt">{titleCase(booking.status)}</span>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="space-y-6">
          <section aria-label="Trip summary" className="overflow-hidden rounded-[10px] bg-ivory ring-1 ring-asphalt/[0.08]">
            <div className="grid sm:grid-cols-[200px_minmax(0,1fr)]">
              <div className="aspect-[4/3] bg-ivory-deep sm:aspect-auto">
                <VehicleImage fileKey={image?.fileKey} thumbKey={image?.thumbKey} category={vehicle.category as VehicleCategory} caption={false} className="h-full w-full object-cover" />
              </div>
              <div className="p-5 sm:p-6">
                <p className="font-heading text-[22px] text-asphalt">
                  {vehicle.make} {vehicle.model}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[14px] text-olive-ink">
                  {partner.status === "approved" && <BadgeCheck className="size-4 text-alpine" aria-hidden />}
                  {partner.businessName}
                </p>
                <dl className="mt-5 grid gap-4 text-[14px] sm:grid-cols-2">
                  <div className="flex gap-2.5">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-olive" aria-hidden />
                    <div>
                      <dt className="text-[12.5px] text-olive-ink">Pickup</dt>
                      <dd className="font-medium text-asphalt">{formatDateTimeIst(booking.startsAt)}</dd>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-olive" aria-hidden />
                    <div>
                      <dt className="text-[12.5px] text-olive-ink">Return</dt>
                      <dd className="font-medium text-asphalt">{formatDateTimeIst(booking.endsAt)}</dd>
                    </div>
                  </div>
                  {pickupLocation && (
                    <div className="flex gap-2.5 sm:col-span-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-olive" aria-hidden />
                      <div>
                        <dt className="text-[12.5px] text-olive-ink">{titleCase(booking.pickupMethod)}</dt>
                        <dd className="font-medium text-asphalt">
                          {pickupLocation.name} · {formatAddress(pickupLocation.addressLine, pickupLocation.area, pickupLocation.town)}
                        </dd>
                      </div>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          </section>

          {snapshot && (
            <section aria-labelledby="price-title" className="rounded-[10px] bg-ivory p-5 ring-1 ring-asphalt/[0.08] sm:p-6">
              <h2 id="price-title" className="font-heading text-[20px] text-asphalt">
                What you pay
              </h2>
              <dl className="mt-4 space-y-2.5 text-[14.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-olive-ink">
                    Rental · {formatDuration(snapshot.rentalDurationHours)} at {formatPaise(snapshot.baseRatePaise)}/
                    {snapshot.rateBasis === "daily" ? "day" : "hour"}
                  </dt>
                  <dd className="tabular text-asphalt">{formatPaise(snapshot.subtotalPaise)}</dd>
                </div>
                {snapshot.deliveryChargePaise > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-olive-ink">Delivery / pickup charge</dt>
                    <dd className="tabular text-asphalt">{formatPaise(snapshot.deliveryChargePaise)}</dd>
                  </div>
                )}
                {snapshot.discountPaise > 0 && (
                  <div className="flex justify-between gap-3 text-alpine">
                    <dt>Discount</dt>
                    <dd className="tabular">−{formatPaise(snapshot.discountPaise)}</dd>
                  </div>
                )}
                {snapshot.taxPaise > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-olive-ink">Tax</dt>
                    <dd className="tabular text-asphalt">{formatPaise(snapshot.taxPaise)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-olive-ink">Refundable security deposit</dt>
                  <dd className="tabular text-asphalt">{formatPaise(snapshot.depositPaise)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-asphalt/10 pt-3 font-heading text-[19px] text-asphalt">
                  <dt>Total {confirmed ? "paid" : "payable now"}</dt>
                  <dd className="tabular">{formatPaise(snapshot.totalPayablePaise)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-[13px] text-olive-ink">The deposit comes back after the return check, less only what you accept or GOibex approves.</p>
              <div className="mt-5 border-t border-asphalt/10 pt-5">
                <h3 className="mb-3 font-heading text-[17px] text-asphalt">If you cancel</h3>
                <RefundDeadlines policy={snapshot.cancellationPolicy} pickupAt={booking.startsAt} now={new Date()} />
                <Link href="/cancellation-policy" className="link-underline mt-3 inline-block text-[14px] text-asphalt">
                  Cancellation policy
                </Link>
              </div>
            </section>
          )}

          <section aria-labelledby="next-title" className="rounded-[10px] bg-alpine/[0.06] p-5 sm:p-6">
            <h2 id="next-title" className="font-heading text-[18px] text-asphalt">
              What happens next
            </h2>
            <ol className="mt-3 space-y-2 text-[14.5px] text-asphalt/85">
              <li>1. Once paid, your rental pass appears in your account.</li>
              <li>2. At pickup, show the pass with your original licence and a photo ID.</li>
              <li>3. You and {partner.businessName} walk round the vehicle and record its condition, fuel and odometer.</li>
            </ol>
          </section>
        </div>

        <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <CheckoutPanel
            bookingId={booking.id}
            status={booking.status}
            holdExpiresAt={booking.holdExpiresAt?.toISOString() ?? null}
            isSandbox={payment?.isSandbox ?? false}
            totalLabel={snapshot ? formatPaise(snapshot.totalPayablePaise) : ""}
            vehicleHref={`/vehicles/${vehicle.slug}`}
            driver={{ name: booking.driverFullName ?? "", phone: booking.driverPhone ?? "", email: user.email }}
          />
          <p className="mt-4 text-center text-[14px] text-olive-ink">
            <Link href="/account/bookings" className="link-underline">
              All my bookings
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
