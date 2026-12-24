"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { startCheckoutAction } from "@/server/actions/booking";
import type { ActionResult } from "@/server/actions/auth";
import { cn } from "@/lib/utils";

/** The same list the server records: CHECKOUT_POLICIES. */
const POLICY_LINKS = [
  ["/terms", "terms"],
  ["/rental-agreement", "rental agreement"],
  ["/cancellation-policy", "cancellation"],
  ["/refund-policy", "refund"],
  ["/security-deposit-policy", "deposit"],
  ["/vehicle-damage-policy", "damage"],
  ["/late-return-policy", "late return"],
  ["/fuel-and-mileage-policy", "fuel and mileage"],
  ["/privacy", "privacy"],
] as const;

const initialState: ActionResult<{ bookingId: string }> | null = null;

const inputClass =
  "h-11 w-full rounded-[6px] border border-asphalt/15 bg-ivory px-3 text-[15px] text-asphalt outline-none transition-colors placeholder:text-asphalt/40 hover:border-asphalt/30 focus-visible:border-alpine focus-visible:ring-2 focus-visible:ring-alpine/20 aria-[invalid=true]:border-expedition-ink";

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.14em] text-olive-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-[12.5px] text-expedition-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[12.5px] text-olive-ink">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function BookingForm({
  vehicleSlug,
  minRentalHours,
  deliveryAvailable,
  defaultStartsAt,
  defaultEndsAt,
  defaultDriverName,
  defaultDriverPhone,
  defaultLicence,
  minDate,
}: {
  vehicleSlug: string;
  minRentalHours: number;
  deliveryAvailable: boolean;
  defaultStartsAt?: string;
  defaultEndsAt?: string;
  defaultDriverName?: string;
  defaultDriverPhone?: string;
  defaultLicence?: string;
  /** Now, in IST, so the picker can't offer the past. */
  minDate: string;
}) {
  const [state, formAction, pending] = useActionState(startCheckoutAction, initialState);
  const [method, setMethod] = useState("partner_counter");
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const aria = (name: string, hint = false) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined,
  });

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        // Keeps what was typed if something needs fixing; React would clear the form otherwise.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="vehicleSlug" value={vehicleSlug} />

      {state && !state.ok && (
        <p role="alert" className="rounded-[6px] bg-expedition/10 px-3 py-2.5 text-[14px] text-expedition-ink">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Field id="startsAt" label="Pickup" error={errors.startsAt}>
          <input id="startsAt" name="startsAt" type="datetime-local" min={minDate} required defaultValue={defaultStartsAt} className={inputClass} {...aria("startsAt")} />
        </Field>
        <Field id="endsAt" label="Return" error={errors.endsAt}>
          <input id="endsAt" name="endsAt" type="datetime-local" min={minDate} required defaultValue={defaultEndsAt} className={inputClass} {...aria("endsAt")} />
        </Field>
      </div>
      <p className="-mt-2 text-[12.5px] text-olive-ink">Times are Indian time (IST). Minimum rental {minRentalHours} hours.</p>

      <Field id="pickupMethod" label="How you'll collect it" error={errors.pickupMethod}>
        <select id="pickupMethod" name="pickupMethod" value={method} onChange={(e) => setMethod(e.target.value)} className={cn(inputClass, "pr-8")}>
          <option value="partner_counter">At the partner&apos;s counter</option>
          {deliveryAvailable && <option value="hotel_delivery">Delivered to my hotel (extra)</option>}
          {deliveryAvailable && <option value="airport_pickup">Airport pickup (extra)</option>}
        </select>
      </Field>
      {method !== "partner_counter" && (
        <Field id="deliveryAddress" label={method === "hotel_delivery" ? "Hotel name and address" : "Airport and flight"} error={errors.deliveryAddress}>
          <input id="deliveryAddress" name="deliveryAddress" required minLength={8} maxLength={400} className={inputClass} {...aria("deliveryAddress")} />
        </Field>
      )}

      <fieldset className="space-y-3 border-t border-asphalt/10 pt-4">
        <legend className="mb-3 text-[14px] font-semibold text-asphalt">Who&apos;s driving</legend>
        <Field id="driverFullName" label="Full name, as on licence" error={errors.driverFullName}>
          <input id="driverFullName" name="driverFullName" required autoComplete="name" defaultValue={defaultDriverName} className={inputClass} {...aria("driverFullName")} />
        </Field>
        <Field id="driverPhone" label="Phone" error={errors.driverPhone} hint="The partner may call about pickup.">
          <input id="driverPhone" name="driverPhone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={defaultDriverPhone} className={inputClass} {...aria("driverPhone", true)} />
        </Field>
        <Field id="driverLicenceNumber" label="Driving licence number" error={errors.driverLicenceNumber} hint="Checked against the original at pickup.">
          <input id="driverLicenceNumber" name="driverLicenceNumber" required autoComplete="off" defaultValue={defaultLicence} className={inputClass} {...aria("driverLicenceNumber", true)} />
        </Field>
      </fieldset>

      <div>
        <label htmlFor="acceptTerms" className="flex cursor-pointer items-start gap-3 text-[13.5px] leading-relaxed text-asphalt">
          <input id="acceptTerms" name="acceptTerms" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-alpine" {...aria("acceptTerms")} />
          <span>
            I have read and accept the {POLICY_LINKS.map(([href, label], i) => (
              <span key={href}>
                {i > 0 && (i === POLICY_LINKS.length - 1 ? " and " : ", ")}
                <Link href={href} target="_blank" className="underline">{label}</Link>
              </span>
            ))}{" "}policies. The driver holds a valid licence for this vehicle.
          </span>
        </label>
        {errors.acceptTerms && <p id="acceptTerms-error" className="mt-1 text-[12.5px] text-expedition-ink">{errors.acceptTerms}</p>}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-expedition text-[15px] font-semibold text-asphalt transition-colors hover:bg-[#f07a4b] disabled:opacity-70"
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Checking availability…
          </>
        ) : (
          "Reserve, then pay"
        )}
      </button>
      <p className="text-center text-[12.5px] text-olive-ink">
        Nothing is charged yet. We hold the vehicle for a short time while you review the total and pay.
      </p>
    </form>
  );
}
