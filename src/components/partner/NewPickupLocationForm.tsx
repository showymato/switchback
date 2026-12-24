"use client";

import type { pickupLocations } from "@/db/schema";
import { ActionForm, Field, TextField } from "@/components/forms/ActionForm";
import { createPickupLocationAction } from "@/server/actions/partner";
import { TownSelect } from "./TownSelect";

export function NewPickupLocationForm({ location: l }: { location?: typeof pickupLocations.$inferSelect }) {
  const townId = `town-${l?.id ?? "new"}`;
  return (
    <ActionForm action={createPickupLocationAction} submit={l ? "Save counter" : "Add counter"} success={l ? "Counter saved" : "Counter added"} reset={!l}>
      {l && <input type="hidden" name="locationId" value={l.id} />}
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field name="name" label="Counter name" defaultValue={l?.name} required />
        <div className="space-y-1.5">
          <label htmlFor={townId} className="text-sm font-medium">Town</label>
          <TownSelect id={townId} name="town" defaultValue={l?.town ?? ""} />
        </div>
        <Field name="area" label="Area" placeholder="e.g. Mall Road" defaultValue={l?.area} required />
        <Field name="addressLine" label="Address" defaultValue={l?.addressLine} required />
        <Field name="openingTime" label="Opens" type="time" defaultValue={l?.openingTime.slice(0, 5) ?? "08:00"} required />
        <Field name="closingTime" label="Closes" type="time" defaultValue={l?.closingTime.slice(0, 5) ?? "20:00"} required />
        <Field name="latitude" label="Latitude" inputMode="decimal" placeholder="32.2437" defaultValue={l?.latitude ?? undefined} />
        <Field name="longitude" label="Longitude" inputMode="decimal" placeholder="77.1889" defaultValue={l?.longitude ?? undefined} />
        <TextField name="pickupInstructions" label="How to find you" placeholder="e.g. Behind the bus stand, blue shutter" className="sm:col-span-2" defaultValue={l?.pickupInstructions ?? undefined} />
      </div>
      <p className="text-xs text-muted-foreground">In Google Maps, press and hold on your counter, then copy the two numbers. They put you on the map; without them you appear in the list only.</p>
    </ActionForm>
  );
}
