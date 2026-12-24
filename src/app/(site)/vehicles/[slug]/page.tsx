import type { Metadata } from "next";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CalendarCheck2, CalendarX2, Clock, MapPin, Navigation, ShieldCheck, Star } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import { PhotoGallery } from "@/components/vehicle-detail/PhotoGallery";
import { ReportListing, ShareButton } from "@/components/vehicle-detail/ListingActions";
import { LocationRequest } from "@/components/site/LocationRequest";
import { BookingForm } from "@/components/vehicles/BookingForm";
import { PickupMap } from "@/components/vehicle-detail/PickupMap";
import { SaveButton } from "@/components/garage/SaveButton";
import { CompareButton } from "@/components/garage/CompareButton";
import { RecordView } from "@/components/garage/RecordView";
import { GarageGrid } from "@/components/garage/GarageGrid";
import { getVehicleBySlug, searchVehicles } from "@/server/queries/vehicles";
import { CATEGORY_LABEL, CATEGORY_PATH, dateProblem, formatDuration, parseIst, parseSearch, searchHref } from "@/lib/search";
import { directionsUrl, formatAddress, parseCoord } from "@/lib/geo";
import { getTown, placeLabel } from "@/lib/himachal";
import { jsonLd } from "@/lib/json-ld";
import { appUrl } from "@/lib/env";
import { mediaUrl } from "@/lib/media";
import { REVIEW_ASPECTS } from "@/lib/reviews";
import { track } from "@/server/services/analytics";
import { getBookingGate } from "@/server/services/readiness";
import { isFourByFour } from "@/lib/vehicle";
import { getCurrentUser } from "@/lib/auth";
import { formatPaise, titleCase, toDatetimeInputValue } from "@/lib/format";
import { offersDelivery } from "@/server/services/booking";
import { DEFAULT_CANCELLATION_POLICY } from "@/server/services/pricing";
import { db } from "@/db";
import { customerProfiles, reviews, users } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import type { VehicleCategory } from "@/db/schema";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getVehicleBySlug(slug);
  const [listed] = result ? await searchVehicles({ slugs: [slug] }) : [];
  if (!result || !listed) return { title: "Vehicle not found", robots: { index: false } };
  const photo = result.images[0];
  return {
    title: `${result.vehicle.make} ${result.vehicle.model} rental in ${result.pickupLocation?.town ?? "Himachal"}`,
    description:
      result.vehicle.description ??
      `${formatPaise(result.vehicle.dailyRatePaise)} a day from ${result.partner.businessName}, with a ${formatPaise(result.vehicle.securityDepositPaise)} refundable deposit.`,
    alternates: { canonical: `/vehicles/${slug}` },
    ...(listed.isDemo ? { robots: { index: false } } : {}),
    ...(photo ? { openGraph: { images: [{ url: mediaUrl(photo.fileKey) }] } } : {}),
  };
}

const P = DEFAULT_CANCELLATION_POLICY;

export default async function VehicleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  // Dates chosen in search travel with the visitor: prefilled here, priced here, and
  // kept on the way back to results.
  const search = parseSearch(await searchParams);
  const result = await getVehicleBySlug(slug);
  if (!result) notFound();

  const { vehicle, partner, pickupLocation, images } = result;
  const category = vehicle.category as VehicleCategory;
  const name = `${vehicle.make} ${vehicle.model}`;

  const startsAt = parseIst(search.startsAt);
  const endsAt = parseIst(search.endsAt);
  const badDates = dateProblem(search.startsAt, search.endsAt);
  const hasDates = Boolean(startsAt && endsAt && !badDates);
  const user = await getCurrentUser();
  // The same rule search uses decides whether the public can see and book this vehicle.
  const [[listed], gate] = await Promise.all([searchVehicles({ slugs: [slug] }), getBookingGate()]);
  const mayPreview = user && (["admin", "super_admin"].includes(user.role) || partner.ownerUserId === user.id);
  if (!listed && !mayPreview) notFound();
  const bookable = Boolean(listed);
  if (!mayPreview) track("vehicle_view", { town: pickupLocation?.town, category });

  const [reviewRows, forDates, sameCategory] = await Promise.all([
    db
      .select({ review: reviews, fullName: users.fullName })
      .from(reviews)
      .innerJoin(users, eq(reviews.customerUserId, users.id))
      .where(and(eq(reviews.vehicleId, vehicle.id), eq(reviews.isPublished, true)))
      .orderBy(desc(reviews.createdAt)),
    // Same availability + pricing path as search results, so the two never disagree.
    bookable && hasDates
      ? searchVehicles({ slugs: [slug], startsAt, endsAt }).then((r) => r[0] ?? null)
      : Promise.resolve(undefined),
    searchVehicles({ category, town: getTown(pickupLocation?.town)?.name }),
  ]);
  const [driver] = user
    ? await db
        .select({ phone: users.phone, licence: customerProfiles.drivingLicenceNumber })
        .from(users)
        .leftJoin(customerProfiles, eq(customerProfiles.userId, users.id))
        .where(eq(users.id, user.id))
    : [];
  const similar = sameCategory.filter((v) => v.vehicle.id !== vehicle.id).slice(0, 3);

  const publishedReviews = reviewRows.map((r) => ({ ...r.review, firstName: r.fullName.split(/\s+/)[0] || "Traveller" }));
  const avgRating =
    publishedReviews.length > 0 ? publishedReviews.reduce((sum, r) => sum + r.rating, 0) / publishedReviews.length : null;

  const fourByFour = isFourByFour(vehicle.features);
  const lat = parseCoord(pickupLocation?.latitude);
  const lng = parseCoord(pickupLocation?.longitude);
  const pin = pickupLocation && lat != null && lng != null ? { lat, lng } : null;

  const specs = [
    { label: "Transmission", value: vehicle.transmission && titleCase(vehicle.transmission) },
    { label: "Seats", value: vehicle.seatingCapacity && String(vehicle.seatingCapacity) },
    { label: "Fuel", value: vehicle.fuelType && titleCase(vehicle.fuelType) },
    { label: "Engine", value: vehicle.engineCc && `${vehicle.engineCc} cc` },
    { label: "Model year", value: vehicle.year && String(vehicle.year) },
    { label: "Drive", value: fourByFour ? "4×4 (listed by partner)" : null },
  ].filter((s): s is { label: string; value: string } => Boolean(s.value));

  const conditions = [
    { label: "Refundable deposit", value: formatPaise(vehicle.securityDepositPaise), note: "Paid with the booking, returned after the return check." },
    { label: "Minimum rental", value: `${vehicle.minRentalHours} hours`, note: null },
    vehicle.includedKmPerDay != null && {
      label: "Included distance",
      value: `${vehicle.includedKmPerDay} km / day`,
      note: vehicle.extraKmRatePaise ? `${formatPaise(vehicle.extraKmRatePaise)} per km after that` : null,
    },
    { label: "Fuel", value: vehicle.fuelPolicy || "Not stated by the partner", note: vehicle.fuelPolicy ? null : "Agree it at pickup. The level is recorded both times." },
    { label: "Late return", value: vehicle.lateFeePerHourPaise ? `${formatPaise(vehicle.lateFeePerHourPaise)} per hour` : "No hourly fee listed", note: "Call the partner before your return time if you’re delayed." },
    (vehicle.minDriverAge || vehicle.minLicenceYears) && {
      label: "Driver",
      value: [vehicle.minDriverAge && `${vehicle.minDriverAge}+ years old`, vehicle.minLicenceYears && `licence held ${vehicle.minLicenceYears}+ years`].filter(Boolean).join(", "),
      note: "Checked against your original licence at pickup.",
    },
    vehicle.deliveryChargePaise > 0 && {
      label: "Hotel delivery / airport pickup",
      value: `+${formatPaise(vehicle.deliveryChargePaise)}`,
      note: "Optional, chosen when you reserve.",
    },
    pickupLocation && {
      label: "Counter hours",
      value: `${pickupLocation.openingTime} – ${pickupLocation.closingTime}`,
      note: "Pickup and return happen inside these hours.",
    },
  ].filter(Boolean) as { label: string; value: string; note: string | null }[];

  const loginHref = `/login?next=${encodeURIComponent(searchHref(`/vehicles/${vehicle.slug}`, { startsAt: search.startsAt, endsAt: search.endsAt }))}`;

  const productData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    category: titleCase(vehicle.category),
    description: vehicle.description ?? undefined,
    offers: {
      "@type": "Offer",
      url: appUrl(`/vehicles/${vehicle.slug}`),
      price: (vehicle.dailyRatePaise / 100).toFixed(2),
      priceCurrency: "INR",
      availability: bookable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    ...(avgRating != null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: avgRating.toFixed(1), reviewCount: publishedReviews.length } }
      : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productData) }} />
      <RecordView slug={vehicle.slug} />

      <div className="mx-auto max-w-[1400px] px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-24 lg:pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center justify-between gap-4">
          <Link
            href={searchHref(CATEGORY_PATH[category], {
              startsAt: search.startsAt,
              endsAt: search.endsAt,
            })}
            className="inline-flex items-center gap-1.5 text-[14px] text-olive-ink hover:text-asphalt"
          >
            <ArrowLeft className="size-4" aria-hidden /> {CATEGORY_LABEL[category].many}
          </Link>
          <div className="flex items-center gap-2">
            <ShareButton title={name} />
            <SaveButton slug={vehicle.slug} name={name} variant="inline" />
            <CompareButton slug={vehicle.slug} className="hidden sm:block" />
          </div>
        </nav>

        {!bookable && <p role="status" className="mt-6 rounded-[8px] bg-expedition/10 px-5 py-4 text-[15px] text-asphalt">Only you can see this page. This vehicle isn’t live yet.</p>}
        {partner.isDemo && <p role="status" className="mt-6 rounded-[8px] bg-expedition/10 px-5 py-4 text-[15px] text-asphalt">Demo listing. It isn’t a real vehicle, and it never appears on the live site.</p>}

        {/* ------------------------------------------------ title */}
        <header className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[4px] bg-asphalt/[0.06] px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-asphalt">
                {CATEGORY_LABEL[category].one}
              </span>
              {fourByFour && (
                <span className="rounded-[4px] bg-alpine px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ivory">4×4</span>
              )}
              {avgRating != null && (
                <span className="inline-flex items-center gap-1 text-[13.5px] text-asphalt">
                  <Star className="size-3.5 fill-expedition text-expedition" aria-hidden />
                  <span className="font-semibold tabular">{avgRating.toFixed(1)}</span>
                  <span className="text-olive-ink">
                    ({publishedReviews.length} review{publishedReviews.length === 1 ? "" : "s"})
                  </span>
                </span>
              )}
            </div>
            <h1 className="font-display mt-3 text-[clamp(2.4rem,1.6rem+3.4vw,4.75rem)] text-asphalt">
              {name}
              {vehicle.year && <span className="ml-3 align-top font-mono text-[0.28em] font-normal tracking-normal text-olive-ink">{vehicle.year}</span>}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-olive-ink">
              <span className="inline-flex items-center gap-1.5">
                {partner.status === "approved" && <BadgeCheck className="size-4 text-alpine" aria-hidden />}
                {partner.businessName}
                {partner.status === "approved" && <span className="sr-only">(verified partner)</span>}
              </span>
              {pickupLocation && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-olive" aria-hidden /> {placeLabel(pickupLocation.area, pickupLocation.town)}
                </span>
              )}
            </p>
          </div>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-16">
          {/* ================================================= main column */}
          <div className="min-w-0">
            <ViewTransition name={`vehicle-photo-${vehicle.id}`}>
              <div>
                <PhotoGallery photos={images.map((i) => ({ id: i.id, fileKey: i.fileKey, thumbKey: i.thumbKey }))} name={name} category={category} />
              </div>
            </ViewTransition>
            {/* spec sheet */}
            {specs.length > 0 && (
              <section aria-labelledby="specs-title" className="mt-12">
                <h2 id="specs-title" className="font-mono text-[11px] uppercase tracking-[0.18em] text-olive-ink">
                  Spec sheet
                </h2>
                <dl className="mt-4 grid grid-cols-2 border-t border-asphalt/10 sm:grid-cols-3">
                  {specs.map((s) => (
                    <div key={s.label} className="border-b border-asphalt/10 py-4 pr-4">
                      <dt className="text-[12.5px] text-olive-ink">{s.label}</dt>
                      <dd className="mt-1 font-heading text-[17px] text-asphalt">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {(vehicle.description || vehicle.features.length > 0) && (
              <section aria-labelledby="about-title" className="mt-12">
                <h2 id="about-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                  About this {category === "suv" ? "SUV" : CATEGORY_LABEL[category].one.toLowerCase()}
                </h2>
                {vehicle.description && <p className="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-asphalt/85">{vehicle.description}</p>}
                {vehicle.features.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2" aria-label="Features listed by the partner">
                    {vehicle.features.map((f) => (
                      <li key={f} className="rounded-full border border-asphalt/12 bg-ivory px-3 py-1.5 text-[13.5px] text-asphalt">
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* conditions */}
            <section aria-labelledby="conditions-title" className="mt-12">
              <h2 id="conditions-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                Rental conditions
              </h2>
              <dl className="mt-5 grid gap-px overflow-hidden rounded-[8px] bg-asphalt/10 ring-1 ring-asphalt/10 sm:grid-cols-2">
                {conditions.map((c) => (
                  <div key={c.label} className="bg-ivory p-4">
                    <dt className="text-[12.5px] text-olive-ink">{c.label}</dt>
                    <dd className="mt-1 font-heading text-[17px] tabular text-asphalt">{c.value}</dd>
                    {c.note && <dd className="mt-1 text-[13px] text-olive-ink">{c.note}</dd>}
                  </div>
                ))}
              </dl>
              {vehicle.usageRestrictions && (
                <div className="mt-6">
                  <h3 className="text-[15px] font-semibold text-asphalt">Where and how you can use it</h3>
                  <p className="mt-1 max-w-[65ch] text-[15px] leading-relaxed text-asphalt/85">{vehicle.usageRestrictions}</p>
                </div>
              )}
              {vehicle.eligibilityRequirements.length > 0 && (
                <div className="mt-6 rounded-[8px] bg-alpine/[0.06] p-5">
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold text-asphalt">
                    <ShieldCheck className="size-4 text-alpine" aria-hidden /> Driver requirements
                  </h3>
                  <ul className="mt-2 space-y-1 text-[14.5px] text-asphalt/85">
                    {vehicle.eligibilityRequirements.map((req) => (
                      <li key={req} className="flex gap-2">
                        <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-alpine" />
                        {req}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* pickup */}
            {pickupLocation && (
              <section aria-labelledby="pickup-title" className="mt-12">
                <h2 id="pickup-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                  Where you pick it up
                </h2>
                <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
                  {pin ? (
                    <PickupMap
                      point={{
                        id: pickupLocation.id,
                        name: pickupLocation.name,
                        lat: pin.lat,
                        lng: pin.lng,
                        vehicles: [{ id: vehicle.id, pricePaise: vehicle.dailyRatePaise }],
                      }}
                    />
                  ) : (
                    <div className="relative grid aspect-[16/9] place-items-center overflow-hidden rounded-[8px] bg-ivory-deep text-center">
                      <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
                      <p className="max-w-[28ch] text-[14px] text-olive-ink">The partner hasn&apos;t pinned this counter on the map yet.</p>
                    </div>
                  )}
                  <div>
                    <p className="font-heading text-[18px] text-asphalt">{pickupLocation.name}</p>
                    <p className="mt-1 text-[14.5px] text-asphalt/80">{formatAddress(pickupLocation.addressLine, pickupLocation.area, pickupLocation.town)}</p>
                    <p className="mt-4 flex items-center gap-2 text-[14px] text-asphalt/80">
                      <Clock className="size-4 text-olive" aria-hidden /> Open {pickupLocation.openingTime} – {pickupLocation.closingTime}
                    </p>
                    {pin && (
                      <a
                        href={directionsUrl(pin.lat, pin.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex h-10 items-center gap-2 rounded-[6px] border border-asphalt/15 px-3.5 text-[14px] font-medium text-asphalt hover:border-asphalt/40"
                      >
                        <Navigation className="size-4" aria-hidden /> Directions
                        <span className="sr-only">(opens your maps app)</span>
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* cancellation */}
            <section aria-labelledby="policy-title" className="mt-12">
              <h2 id="policy-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                If your plans change
              </h2>
              <ol className="mt-5 grid gap-px overflow-hidden rounded-[8px] bg-asphalt/10 ring-1 ring-asphalt/10 sm:grid-cols-3">
                <li className="bg-ivory p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-alpine">{P.freeCancellationHours}h+ before pickup</p>
                  <p className="mt-2 font-heading text-[17px] text-asphalt">Full refund</p>
                </li>
                <li className="bg-ivory p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-olive-ink">
                    {P.partialRefundCutoffHours}–{P.freeCancellationHours}h before
                  </p>
                  <p className="mt-2 font-heading text-[17px] text-asphalt">{P.partialRefundPercent}% of rental back</p>
                </li>
                <li className="bg-ivory p-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-expedition-ink">Under {P.partialRefundCutoffHours}h</p>
                  <p className="mt-2 font-heading text-[17px] text-asphalt">Rental non-refundable</p>
                </li>
              </ol>
              <p className="mt-3 text-[14px] text-olive-ink">
                The security deposit is always refunded in full if you cancel before pickup.{" "}
                <Link href="/cancellation-policy" className="link-underline text-asphalt">
                  Full policy
                </Link>
              </p>
            </section>

            {/* reviews */}
            <section aria-labelledby="reviews-title" className="mt-12">
              <h2 id="reviews-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                Reviews
              </h2>
              {publishedReviews.length === 0 ? (
                <p className="mt-3 text-[14.5px] text-olive-ink">
                  No reviews yet. Reviews can only be written by travellers who completed a rental of this vehicle.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {publishedReviews.map((r) => (
                    <li key={r.id} className="rounded-[8px] border border-asphalt/10 p-4">
                      <p className="flex items-center gap-1 text-[14px] font-semibold text-asphalt">
                        <Star className="size-3.5 fill-expedition text-expedition" aria-hidden /> {r.rating} / 5
                      </p>
                      {r.comment && <p className="mt-1.5 text-[14.5px] text-asphalt/85">{r.comment}</p>}
                      <p className="mt-2 text-[13px] text-olive-ink">
                        {[r.firstName, ...REVIEW_ASPECTS.filter((x) => r.aspects[x.key]).map((x) => `${x.label} ${r.aspects[x.key]}/5`)].join(", ")}
                      </p>
                      {r.partnerResponse && (
                        <p className="mt-3 bg-ivory-deep px-4 py-3 text-[14px] text-asphalt/85">
                          <span className="font-semibold">{partner.businessName} replied:</span> {r.partnerResponse}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-[14px]"><Link href="/how-reviews-work" className="link-underline text-olive-ink">How reviews work</Link></p>
            </section>

            <section aria-labelledby="faq-title" className="mt-12">
              <h2 id="faq-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
                Good to know
              </h2>
              <Accordion className="mt-3">
                <AccordionItem value="docs">
                  <AccordionTrigger>What do I bring at pickup?</AccordionTrigger>
                  <AccordionContent>
                    Your original driving licence, one photo ID, and your rental pass (or booking reference) from
                    your GOibex account.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="deposit">
                  <AccordionTrigger>When is the deposit returned?</AccordionTrigger>
                  <AccordionContent>
                    After the return check confirms the vehicle&apos;s condition, minus only charges you&apos;ve been shown
                    evidence for.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="roads">
                  <AccordionTrigger>Can I take it over the passes?</AccordionTrigger>
                  <AccordionContent>
                    Permits, seasonal closures and road conditions decide that, not the vehicle. Check with{" "}
                    {partner.businessName} and the local authorities before you set out. See the{" "}
                    <Link href="/field-guide/permits-and-road-status" className="underline">
                      Field Guide
                    </Link>
                    .
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              {bookable && (
                <div className="mt-8">
                  {user ? <ReportListing slug={vehicle.slug} /> : <Link href={loginHref} className="link-underline text-[14.5px] text-olive-ink">Sign in to report this listing</Link>}
                </div>
              )}
            </section>
          </div>

          {/* ================================================= booking panel */}
          <aside id="book" aria-labelledby="book-title" className="scroll-mt-[calc(var(--header-h)+1rem)]">
            <div className="rounded-[10px] bg-ivory p-6 shadow-[0_1px_0_rgb(25_28_25/0.04),0_24px_60px_-28px_rgb(25_28_25/0.35)] ring-1 ring-asphalt/[0.08] lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <h2 id="book-title" className="sr-only">
                Book this vehicle
              </h2>
              <p className="text-asphalt">
                <span className="font-display text-[34px] tabular">{formatPaise(vehicle.dailyRatePaise)}</span>
                <span className="ml-1.5 text-[14px] text-olive-ink">/ day</span>
              </p>
              {vehicle.hourlyRatePaise ? (
                <p className="text-[13.5px] text-olive-ink">or {formatPaise(vehicle.hourlyRatePaise)} / hour for rentals under a day</p>
              ) : null}

              {badDates && <p className="mt-4 text-[14px] text-expedition-ink">{badDates.replace(" above", " below")}</p>}

              {/* availability + price for the searched dates */}
              {bookable && hasDates && (
                <div className="mt-5 rounded-[8px] bg-ivory-deep p-4">
                  {forDates === null ? (
                    <p className="flex items-start gap-2 text-[14px] text-asphalt">
                      <CalendarX2 className="mt-0.5 size-4 shrink-0 text-expedition-ink" aria-hidden />
                      Not available for your dates. Try different dates below.
                    </p>
                  ) : forDates?.quoteError ? (
                    <p className="text-[14px] text-expedition-ink">{forDates.quoteError}</p>
                  ) : forDates?.quote ? (
                    <>
                      <p className="flex items-center gap-2 text-[13.5px] font-medium text-alpine">
                        <CalendarCheck2 className="size-4" aria-hidden /> Available for your dates
                      </p>
                      <dl className="mt-3 space-y-1.5 text-[14px]">
                        <div className="flex justify-between gap-3">
                          <dt className="text-olive-ink">Rental · {formatDuration(forDates.quote.hours)}</dt>
                          <dd className="tabular text-asphalt">{formatPaise(forDates.quote.subtotalPaise)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-olive-ink">Refundable deposit</dt>
                          <dd className="tabular text-asphalt">{formatPaise(vehicle.securityDepositPaise)}</dd>
                        </div>
                        <div className="flex justify-between gap-3 border-t border-asphalt/10 pt-2 font-semibold">
                          <dt className="text-asphalt">Payable at booking</dt>
                          <dd className="tabular text-asphalt">{formatPaise(forDates.quote.subtotalPaise + vehicle.securityDepositPaise)}</dd>
                        </div>
                      </dl>
                      <p className="mt-2 text-[12px] text-olive-ink">Delivery, if you choose it, is added on the next step.</p>
                    </>
                  ) : null}
                </div>
              )}

              <div className="mt-6">
                {!bookable ? (
                  <p className="rounded-[8px] bg-ivory-deep px-4 py-3 text-[14px] text-olive-ink">This vehicle is not open for booking right now.</p>
                ) : !gate.open ? (
                  <div>
                    <p className="text-[15px] leading-relaxed text-asphalt">Bookings aren’t open yet. Leave your email and we’ll tell you when they are.</p>
                    {pickupLocation && getTown(pickupLocation.town) && (
                      <div className="mt-5"><LocationRequest town={getTown(pickupLocation.town)!.name} category={category} /></div>
                    )}
                  </div>
                ) : !user ? (
                  <div className="space-y-3">
                    <p className="text-[14px] text-olive-ink">Sign in or create an account to reserve. Your dates come with you.</p>
                    <Link
                      href={loginHref}
                      className="flex h-12 w-full items-center justify-center rounded-[6px] bg-expedition text-[15px] font-semibold text-asphalt hover:bg-[#f07a4b]"
                    >
                      Sign in to book
                    </Link>
                  </div>
                ) : user.role !== "customer" ? (
                  <p className="rounded-[8px] bg-ivory-deep px-4 py-3 text-[14px] text-olive-ink">Bookings are made from a traveller account.</p>
                ) : (
                  <BookingForm
                    vehicleSlug={vehicle.slug}
                    minRentalHours={vehicle.minRentalHours}
                    deliveryAvailable={offersDelivery(vehicle)}
                    defaultStartsAt={search.startsAt}
                    defaultEndsAt={search.endsAt}
                    defaultDriverName={user.fullName}
                    defaultDriverPhone={driver?.phone ?? undefined}
                    defaultLicence={driver?.licence ?? undefined}
                    minDate={toDatetimeInputValue(new Date())}
                  />
                )}
              </div>

              <ul className="mt-6 space-y-2 border-t border-asphalt/10 pt-5 text-[13.5px] text-asphalt/80">
                <li className="flex gap-2">
                  <BadgeCheck className="size-4 shrink-0 text-alpine" aria-hidden /> Partner reviewed by GOibex before listing
                </li>
                <li className="flex gap-2">
                  <ShieldCheck className="size-4 shrink-0 text-alpine" aria-hidden /> Free cancellation {P.freeCancellationHours}h+ before pickup
                </li>
              </ul>
            </div>
          </aside>
        </div>

        {similar.length > 0 && (
          <section aria-labelledby="similar-title" className="mt-20">
            <h2 id="similar-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">Similar {CATEGORY_LABEL[category].many.toLowerCase()} nearby</h2>
            <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((v) => (
                <li key={v.vehicle.id}><VehicleCard data={{ ...v, images: v.images.map((i) => ({ fileKey: i.fileKey, thumbKey: i.thumbKey })) }} /></li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-20">
          <GarageGrid list="recent" exclude={vehicle.slug} limit={3} title="Recently viewed" />
        </div>
      </div>

      {/* mobile booking bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-asphalt/10 bg-ivory/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-asphalt">
              <span className="font-heading text-[20px] tabular">{formatPaise(vehicle.dailyRatePaise)}</span>
              <span className="ml-1 text-[13px] text-olive-ink">/ day</span>
            </p>
            {forDates?.quote && (
              <p className="text-[12.5px] text-olive-ink">
                {formatPaise(forDates.quote.subtotalPaise)} for {formatDuration(forDates.quote.hours)}
              </p>
            )}
          </div>
          <a href="#book" className="inline-flex h-11 items-center rounded-[6px] bg-expedition px-5 text-[15px] font-semibold text-asphalt">
            {bookable ? "Book" : "Details"}
          </a>
        </div>
      </div>
    </>
  );
}
