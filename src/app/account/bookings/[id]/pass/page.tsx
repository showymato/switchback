import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { ArrowLeft, Navigation } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBookingForCustomer } from "@/server/queries/bookings";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";
import { directionsUrl, formatAddress, formatLatLng, parseCoord } from "@/lib/geo";
import { PrintButton } from "@/components/checkout/PrintButton";
import { VehicleGlyph } from "@/components/brand/VehicleGlyph";
import type { VehicleCategory } from "@/db/schema";

export const metadata: Metadata = { title: "Rental pass" };

/** Statuses where the vehicle is actually reserved for the traveller. */
const PASS_STATUSES = ["pending_partner_confirmation", "confirmed", "pickup_in_progress", "active", "return_in_progress"];

export default async function RentalPassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const data = await getBookingForCustomer(id, user.id);
  if (!data) notFound();
  const { booking, vehicle, partner, pickupLocation, snapshot, payment } = data;

  if (!PASS_STATUSES.includes(booking.status)) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-[28px] text-asphalt">No rental pass for this booking</h1>
        <p className="mt-2 text-[15px] text-olive-ink">
          A pass is issued once a booking is paid, and stays available until the vehicle is returned. This booking is{" "}
          <strong className="text-asphalt">{titleCase(booking.status).toLowerCase()}</strong>.
        </p>
        <Link href={`/account/bookings/${booking.id}`} className="link-underline mt-4 inline-block text-[15px] text-asphalt">
          Back to booking
        </Link>
      </div>
    );
  }

  const lat = parseCoord(pickupLocation?.latitude);
  const lng = parseCoord(pickupLocation?.longitude);
  const sandbox = payment?.isSandbox ?? false;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/account/bookings/${booking.id}`} className="inline-flex items-center gap-1.5 text-[14px] text-olive-ink hover:text-asphalt">
          <ArrowLeft className="size-4" aria-hidden /> Booking details
        </Link>
        <PrintButton />
      </div>

      <article id="rental-pass" aria-labelledby="pass-title" className="mx-auto max-w-[760px] overflow-hidden rounded-[14px] bg-ivory shadow-[0_30px_80px_-40px_rgb(25_28_25/0.5)] ring-1 ring-asphalt/10 print:shadow-none">
        {/* header band */}
        <div className="relative isolate overflow-hidden bg-alpine-deep px-6 py-6 text-ivory sm:px-8">
          <div aria-hidden className="contours absolute inset-0 -z-10 text-ivory opacity-[0.07]" />
          <div className="flex items-start justify-between gap-4">
            <Image src="/brand/goibex-logo-light.png" alt="GOibex" width={132} height={40} className="h-8 w-auto" />
            <p className="text-right font-mono text-[10.5px] uppercase tracking-[0.18em] text-ivory/70">
              Rental pass
              <br />
              <span className="text-ivory">{titleCase(booking.status)}</span>
            </p>
          </div>
          <h1 id="pass-title" className="font-display mt-8 text-[clamp(2rem,1.4rem+2.6vw,3.25rem)]">
            {vehicle.make} {vehicle.model}
          </h1>
          <p className="mt-1 text-[15px] text-ivory/75">
            {partner.businessName}
            {vehicle.registrationNumber ? ` · ${vehicle.registrationNumber}` : ""}
          </p>
        </div>

        {sandbox && (
          <p className="border-b border-dashed border-expedition/60 bg-expedition/[0.08] px-6 py-2.5 text-[13px] text-asphalt sm:px-8">
            <strong>Test booking.</strong> Payment was simulated in test mode; no money was taken. Partners won&apos;t honour this pass.
          </p>
        )}

        {/* reference + times */}
        <div className="grid gap-px bg-asphalt/10 sm:grid-cols-[1.25fr_1fr_1fr]">
          <div className="bg-ivory px-6 py-5 sm:px-8">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Reference</p>
            <p className="mt-1 whitespace-nowrap font-mono text-[21px] font-semibold tracking-[0.04em] text-asphalt">{booking.reference}</p>
          </div>
          <div className="bg-ivory px-6 py-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Pickup</p>
            <p className="mt-1 font-heading text-[17px] text-asphalt">{formatDateTimeIst(booking.startsAt)}</p>
          </div>
          <div className="bg-ivory px-6 py-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Return by</p>
            <p className="mt-1 font-heading text-[17px] text-asphalt">{formatDateTimeIst(booking.endsAt)}</p>
          </div>
        </div>

        {/* perforation */}
        <div aria-hidden className="relative h-6 bg-ivory">
          <span className="absolute -left-3 top-0 size-6 rounded-full bg-ivory-deep" />
          <span className="absolute -right-3 top-0 size-6 rounded-full bg-ivory-deep" />
          <span className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-asphalt/15" />
        </div>

        <div className="grid gap-8 px-6 pb-8 sm:grid-cols-[minmax(0,1fr)_200px] sm:px-8">
          <div className="space-y-6">
            {pickupLocation && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">{titleCase(booking.pickupMethod)}</p>
                <p className="mt-1 font-heading text-[18px] text-asphalt">{pickupLocation.name}</p>
                <p className="text-[14.5px] text-asphalt/80">
                  {formatAddress(pickupLocation.addressLine, pickupLocation.area, pickupLocation.town)}
                </p>
                <p className="mt-1 text-[13.5px] text-olive-ink">
                  Counter open {pickupLocation.openingTime}–{pickupLocation.closingTime}
                  {lat != null && lng != null ? ` · ${formatLatLng(lat, lng)}` : ""}
                </p>
                {lat != null && lng != null && (
                  <a
                    href={directionsUrl(lat, lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-alpine underline-offset-4 hover:underline print:hidden"
                  >
                    <Navigation className="size-4" aria-hidden /> Directions <span className="sr-only">(opens your maps app)</span>
                  </a>
                )}
              </div>
            )}
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Driver</p>
              <p className="mt-1 text-[15px] text-asphalt">{booking.driverFullName}</p>
            </div>
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Bring with you</p>
              <ul className="mt-2 space-y-1.5 text-[14.5px] text-asphalt/85">
                <li>☐ Original driving licence (the one you booked with)</li>
                <li>☐ Government photo ID</li>
                <li>☐ This pass, on your phone or printed</li>
              </ul>
            </div>
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">At pickup</p>
              <p className="mt-1 text-[14.5px] text-asphalt/85">
                Walk round the vehicle with the partner and agree the recorded condition, fuel level and odometer before
                you ride away. Both of you keep that record.
              </p>
            </div>
          </div>

          <div className="space-y-5 sm:border-l sm:border-asphalt/10 sm:pl-6">
            <VehicleGlyph category={vehicle.category as VehicleCategory} className="w-full text-alpine" />
            {snapshot && (
              <dl className="space-y-2 text-[13.5px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-olive-ink">Paid</dt>
                  <dd className="tabular text-asphalt">{formatPaise(snapshot.totalPayablePaise)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-olive-ink">Deposit held</dt>
                  <dd className="tabular text-asphalt">{formatPaise(snapshot.depositPaise)}</dd>
                </div>
                {snapshot.includedKm != null && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-olive-ink">Included distance</dt>
                    <dd className="tabular text-asphalt">{snapshot.includedKm} km</dd>
                  </div>
                )}
              </dl>
            )}
            <p className="text-[12.5px] leading-snug text-olive-ink">
              Problem at pickup? Open a support case from your booking. GOibex is the booking marketplace; the vehicle is
              provided by {partner.businessName}.
            </p>
          </div>
        </div>
      </article>
    </div>
  );
}
