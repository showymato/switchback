"use client";

import { useState } from "react";
import type { Vehicle } from "@/db/schema";
import { ActionForm, CheckField, Field, SelectField, TextField } from "@/components/forms/ActionForm";
import { createVehicleAction, updateVehicleAction } from "@/server/actions/partner";

const rupees = (paise?: number | null) => (paise == null ? undefined : paise / 100);
const num = { type: "number", inputMode: "numeric", min: 0 } as const;

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-border pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left font-heading text-base">{title}</legend>
      {note && <p className="clear-both text-sm text-muted-foreground">{note}</p>}
      <div className="clear-both grid grid-cols-1 gap-x-4 gap-y-3 pt-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function VehicleForm({ vehicle: v, pickupLocations }: { vehicle?: Vehicle; pickupLocations: { value: string; label: string }[] }) {
  const [delivery, setDelivery] = useState(v ? v.deliveryChargePaise > 0 || v.pickupMethods.some((m) => m !== "partner_counter") : false);
  return (
    <ActionForm action={v ? updateVehicleAction : createVehicleAction} submit={v ? "Save changes" : "Continue to photos"} success={v ? "Vehicle saved" : undefined} className="space-y-6">
      {v && <input type="hidden" name="vehicleId" value={v.id} />}
      <Group title="Vehicle">
        <SelectField name="category" label="Category" defaultValue={v?.category ?? ""} empty="Choose one" required options={[{ value: "motorcycle", label: "Motorcycle" }, { value: "scooter", label: "Scooter" }, { value: "car", label: "Car" }, { value: "suv", label: "SUV or 4×4" }]} />
        <SelectField name="pickupLocationId" label="Pickup counter" defaultValue={v?.pickupLocationId ?? pickupLocations[0]?.value} options={pickupLocations} />
        <Field name="make" label="Make" defaultValue={v?.make} required maxLength={60} />
        <Field name="model" label="Model and variant" defaultValue={v?.model} required maxLength={80} />
        <Field name="year" label="Year" {...num} defaultValue={v?.year ?? undefined} />
        <Field name="registrationNumber" label="Registration number" hint="Never shown on the public listing." defaultValue={v?.registrationNumber} required autoCapitalize="characters" />
        <SelectField name="transmission" label="Transmission" defaultValue={v?.transmission ?? ""} empty="Not stated" options={[{ value: "manual", label: "Manual" }, { value: "automatic", label: "Automatic" }]} />
        <SelectField name="fuelType" label="Fuel" defaultValue={v?.fuelType ?? ""} empty="Not stated" options={["petrol", "diesel", "electric", "hybrid"].map((f) => ({ value: f, label: f[0].toUpperCase() + f.slice(1) }))} />
        <Field name="seatingCapacity" label="Seats" {...num} defaultValue={v?.seatingCapacity ?? undefined} />
        <Field name="engineCc" label="Engine (cc)" {...num} defaultValue={v?.engineCc ?? undefined} />
        <Field name="luggage" label="Luggage space" placeholder="e.g. Saddle bags, 40 L" defaultValue={v?.luggage ?? undefined} />
        <Field name="features" label="Features" hint="Separate with commas. Write 4x4 here if it has four-wheel drive." defaultValue={v?.features.join(", ")} />
        <TextField name="description" label="Description" className="sm:col-span-2" defaultValue={v?.description ?? undefined} maxLength={3000} />
      </Group>

      <Group title="Price" note="Whole rupees. A change never affects bookings already made.">
        <Field name="dailyRatePaise" label="Per day (₹)" {...num} defaultValue={rupees(v?.dailyRatePaise)} required />
        <Field name="securityDepositPaise" label="Refundable deposit (₹)" {...num} defaultValue={rupees(v?.securityDepositPaise)} required />
        <Field name="weekendRatePaise" label="Per weekend day (₹)" hint="Optional" {...num} defaultValue={rupees(v?.weekendRatePaise)} />
        <Field name="hourlyRatePaise" label="Per hour (₹)" hint="Optional, for rentals under 24 hours" {...num} defaultValue={rupees(v?.hourlyRatePaise)} />
        <Field name="includedKmPerDay" label="Kilometres included per day" hint="Leave empty for no limit" {...num} defaultValue={v?.includedKmPerDay ?? undefined} />
        <Field name="extraKmRatePaise" label="Each extra km (₹)" {...num} defaultValue={rupees(v?.extraKmRatePaise)} />
        <Field name="lateFeePerHourPaise" label="Late return, per hour (₹)" hint="Leave empty to charge nothing" {...num} defaultValue={rupees(v?.lateFeePerHourPaise)} />
        <Field name="minRentalHours" label="Shortest rental (hours)" {...num} min={1} defaultValue={v?.minRentalHours ?? 24} required />
        <CheckField name="offersDelivery" className="sm:col-span-2" checked={delivery} onChange={(e) => setDelivery(e.target.checked)}>
          I can deliver this vehicle to a hotel or address
        </CheckField>
        {delivery && <Field name="deliveryChargePaise" label="Delivery charge (₹)" hint="0 for free delivery" {...num} defaultValue={rupees(v?.deliveryChargePaise) ?? 0} />}
      </Group>

      <Group title="Rental conditions" note="Travellers see these before they book, and they are fixed on the booking.">
        <Field name="minDriverAge" label="Minimum driver age" {...num} min={18} defaultValue={v?.minDriverAge ?? undefined} />
        <Field name="minLicenceYears" label="Years licence held" {...num} defaultValue={v?.minLicenceYears ?? undefined} />
        <Field name="fuelPolicy" label="Fuel" placeholder="e.g. Return with the same level" defaultValue={v?.fuelPolicy ?? undefined} />
        <Field name="eligibilityRequirements" label="Other requirements" hint="Separate with commas" defaultValue={v?.eligibilityRequirements.join(", ")} />
        <TextField name="usageRestrictions" label="Where it can’t go" placeholder="e.g. Not beyond Keylong" className="sm:col-span-2" defaultValue={v?.usageRestrictions ?? undefined} maxLength={500} />
      </Group>
    </ActionForm>
  );
}
