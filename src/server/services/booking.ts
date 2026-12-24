import crypto from "crypto";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookingPriceSnapshots, bookingStatusEvents, bookings, partners, pickupLocations, policyAcceptances, vehicles } from "@/db/schema";
import type { AcceptedDocument, PickupMethod } from "@/db/schema";
import { isProduction } from "@/lib/env";
import { counterHoursProblem } from "@/lib/counter-hours";
import { MAX_RENTAL_DAYS } from "@/lib/search";
import { listingBlocker } from "./inventory";
import { getOperations } from "./settings";
import { calculatePrice } from "./pricing";
import { hasMaintenanceOverlap, isPostgresExclusionViolation, lockVehicle, releaseExpiredHolds } from "./availability";

export class BookingError extends Error {}

/** Enough to compare a couple of options, not enough to lock up a town. */
const MAX_OPEN_HOLDS = 3;

function generateReference() {
  // No 0/O or 1/I: people read these out over the phone.
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `GOX-${Array.from(crypto.randomBytes(8), (b) => letters[b % letters.length]).join("")}`;
}

export interface CreateHoldInput {
  vehicleSlug: string;
  customerUserId: string;
  startsAt: Date;
  endsAt: Date;
  pickupMethod: PickupMethod;
  driverFullName: string;
  driverPhone: string;
  driverLicenceNumber: string;
  deliveryAddress?: string;
  /** What the customer ticked, stored word for word with the booking. */
  acceptance?: { documents: AcceptedDocument[]; statement: string };
}

export interface CreateHoldResult {
  bookingId: string;
  reference: string;
}

export function offersDelivery(vehicle: { pickupMethods: PickupMethod[]; deliveryChargePaise: number }) {
  return vehicle.deliveryChargePaise > 0 || vehicle.pickupMethods.some((m) => m !== "partner_counter");
}

/**
 * Creates a time-limited booking hold with its immutable price snapshot. Relies on
 * the database exclusion constraint (not just the application check) as the final
 * word on whether two concurrent requests can reserve the same vehicle — see
 * acceptance test #7.
 */
export async function createBookingHold(input: CreateHoldInput): Promise<CreateHoldResult> {
  const now = new Date();

  if (input.endsAt.getTime() <= input.startsAt.getTime()) {
    throw new BookingError("Return time must be after pickup time.");
  }
  if (input.startsAt.getTime() < now.getTime() - 5 * 60 * 1000) {
    throw new BookingError("Pickup time must be in the future.");
  }
  const spanDays = (input.endsAt.getTime() - input.startsAt.getTime()) / (24 * 60 * 60 * 1000);
  if (spanDays > MAX_RENTAL_DAYS) {
    throw new BookingError(`Bookings longer than ${MAX_RENTAL_DAYS} days are not supported yet — contact support.`);
  }

  const { holdMinutes } = await getOperations();

  try {
    return await db.transaction(async (tx) => {
      const [vehicle] = await tx
        .select()
        .from(vehicles)
        .where(and(eq(vehicles.slug, input.vehicleSlug), eq(vehicles.isListed, true), eq(vehicles.status, "published")))
        .limit(1);

      if (!vehicle) throw new BookingError("This vehicle is not available for booking.");

      const [partner] = await tx.select().from(partners).where(eq(partners.id, vehicle.partnerId)).limit(1);
      if (!partner || partner.status !== "approved") {
        throw new BookingError("This vehicle's rental partner is not currently approved.");
      }

      if (isProduction()) {
        const problem = partner.isDemo ? "This is a demo listing and can’t be booked." : await listingBlocker(tx, vehicle);
        if (problem) throw new BookingError(partner.isDemo ? problem : "This vehicle isn’t open for booking right now.");
      }

      const delivery = input.pickupMethod !== "partner_counter";
      if (delivery && !offersDelivery(vehicle)) throw new BookingError("This partner doesn’t deliver this vehicle. Choose counter pickup.");
      if (delivery && !input.deliveryAddress) throw new BookingError("Tell us where to deliver the vehicle.");

      const [counter] = vehicle.pickupLocationId
        ? await tx.select().from(pickupLocations).where(eq(pickupLocations.id, vehicle.pickupLocationId)).limit(1)
        : [];
      const hoursProblem = counter && counterHoursProblem(counter, input.startsAt, input.endsAt);
      if (hoursProblem) throw new BookingError(hoursProblem);

      await lockVehicle(tx, vehicle.id);
      await releaseExpiredHolds(tx, vehicle.id);

      const [{ open }] = await tx
        .select({ open: sql<number>`count(*)::int` })
        .from(bookings)
        .where(
          and(
            eq(bookings.customerUserId, input.customerUserId),
            inArray(bookings.status, ["pending_checkout", "awaiting_payment"]),
            gt(bookings.holdExpiresAt, now)
          )
        );
      if (open >= MAX_OPEN_HOLDS) {
        throw new BookingError(`You’re already holding ${MAX_OPEN_HOLDS} vehicles. Pay for one or cancel it in My bookings first.`);
      }

      if (await hasMaintenanceOverlap(tx, vehicle.id, input.startsAt, input.endsAt)) {
        throw new BookingError("This vehicle is blocked by the partner for part of the selected period.");
      }

      const price = calculatePrice({
        vehicle,
        commissionBps: partner.commissionBps,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        pickupMethod: input.pickupMethod,
      });

      const reference = generateReference();
      const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60_000);

      const [booking] = await tx
        .insert(bookings)
        .values({
          reference,
          vehicleId: vehicle.id,
          customerUserId: input.customerUserId,
          pickupLocationId: vehicle.pickupLocationId,
          pickupMethod: input.pickupMethod,
          status: "pending_checkout",
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          holdExpiresAt,
          driverFullName: input.driverFullName,
          driverPhone: input.driverPhone,
          driverLicenceNumber: input.driverLicenceNumber,
          deliveryAddress: delivery ? input.deliveryAddress : null,
        })
        .returning({ id: bookings.id, reference: bookings.reference });

      await tx.insert(bookingPriceSnapshots).values({
        bookingId: booking.id,
        rateBasis: price.rateBasis,
        rentalDurationHours: price.rentalDurationHours,
        baseRatePaise: price.baseRatePaise,
        subtotalPaise: price.subtotalPaise,
        deliveryChargePaise: price.deliveryChargePaise,
        discountPaise: price.discountPaise,
        taxPaise: price.taxPaise,
        platformCommissionPaise: price.platformCommissionPaise,
        depositPaise: price.depositPaise,
        totalPayablePaise: price.totalPayablePaise,
        partnerPayoutPaise: price.partnerPayoutPaise,
        includedKm: price.includedKm,
        extraKmRatePaise: price.extraKmRatePaise,
        cancellationPolicy: price.cancellationPolicy,
        rentalTerms: {
          minDriverAge: vehicle.minDriverAge,
          minLicenceYears: vehicle.minLicenceYears,
          fuelPolicy: vehicle.fuelPolicy,
          lateFeePerHourPaise: vehicle.lateFeePerHourPaise,
          usageRestrictions: vehicle.usageRestrictions,
          eligibility: vehicle.eligibilityRequirements,
        },
      });

      if (input.acceptance) {
        await tx.insert(policyAcceptances).values({ userId: input.customerUserId, bookingId: booking.id, context: "checkout", ...input.acceptance });
      }

      await tx.insert(bookingStatusEvents).values({
        bookingId: booking.id,
        fromStatus: null,
        toStatus: "pending_checkout",
        actorRole: "customer",
        reason: "Checkout started",
      });

      return { bookingId: booking.id, reference: booking.reference };
    });
  } catch (err) {
    if (isPostgresExclusionViolation(err)) {
      throw new BookingError(
        "This vehicle was just reserved for an overlapping period by another customer. Please choose different dates."
      );
    }
    throw err;
  }
}
