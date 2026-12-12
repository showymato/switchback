"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { startCheckoutAction } from "@/server/actions/booking";
import type { ActionResult } from "@/server/actions/auth";
import { cn } from "@/lib/utils";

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
}: {
  vehicleSlug: string;
  minRentalHours: number;
  deliveryAvailable: boolean;
  defaultStartsAt?: string;
  defaultEndsAt?: string;
  defaultDriverName?: string;
}) {
  const [state, formAction, pending] = useActionState(startCheckoutAction, initialState);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const aria = (name: string, hint = false) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined,
  });

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="vehicleSlug" value={vehicleSlug} />

      {state && !state.ok && (
        <p role="alert" className="rounded-[6px] bg-expedition/10 px-3 py-2.5 text-[14px] text-expedition-ink">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Field id="startsAt" label="Pickup" error={errors.startsAt}>
          <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={defaultStartsAt} className={inputClass} {...aria("startsAt")} />
        </Field>
        <Field id="endsAt" label="Return" error={errors.endsAt}>
          <input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={defaultEndsAt} className={inputClass} {...aria("endsAt")} />
        </Field>
      </div>
      <p className="-mt-2 text-[12.5px] text-olive-ink">Times are Manali time (IST). Minimum rental {minRentalHours} hours.</p>

      <Field id="pickupMethod" label="How you'll collect it" error={errors.pickupMethod}>
        <select id="pickupMethod" name="pickupMethod" defaultValue="partner_counter" className={cn(inputClass, "pr-8")}>
          <option value="partner_counter">At the partner&apos;s counter</option>
          {deliveryAvailable && <option value="hotel_delivery">Delivered to my hotel (extra)</option>}
          {deliveryAvailable && <option value="airport_pickup">Airport pickup (extra)</option>}
        </select>
      </Field>

      <fieldset className="space-y-3 border-t border-asphalt/10 pt-4">
        <legend className="mb-3 text-[14px] font-semibold text-asphalt">Who&apos;s driving</legend>
        <Field id="driverFullName" label="Full name, as on licence" error={errors.driverFullName}>
          <input id="driverFullName" name="driverFullName" required autoComplete="name" defaultValue={defaultDriverName} className={inputClass} {...aria("driverFullName")} />
        </Field>
        <Field id="driverPhone" label="Phone" error={errors.driverPhone} hint="The partner may call about pickup.">
          <input id="driverPhone" name="driverPhone" type="tel" required autoComplete="tel" inputMode="tel" className={inputClass} {...aria("driverPhone", true)} />
        </Field>
        <Field id="driverLicenceNumber" label="Driving licence number" error={errors.driverLicenceNumber} hint="Checked against the original at pickup.">
          <input id="driverLicenceNumber" name="driverLicenceNumber" required autoComplete="off" className={inputClass} {...aria("driverLicenceNumber", true)} />
        </Field>
      </fieldset>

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
          "Reserve · pay on next step"
        )}
      </button>
      <p className="text-center text-[12.5px] text-olive-ink">
        Nothing is charged yet. We hold the vehicle for 15 minutes while you review the total and pay.
      </p>
    </form>
  );
}
