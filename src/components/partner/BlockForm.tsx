"use client";

import { ActionForm, Field, SelectField } from "@/components/forms/ActionForm";
import { blockMaintenanceAction } from "@/server/actions/partner";

export function BlockForm({ vehicles, now }: { vehicles: { value: string; label: string }[]; now: string }) {
  return (
    <ActionForm action={blockMaintenanceAction} submit="Block these dates" success="Dates blocked" reset>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <SelectField name="vehicleId" label="Vehicle" options={vehicles} />
        <SelectField name="kind" label="Why" options={[{ value: "offline_booking", label: "Rented outside GOibex" }, { value: "maintenance", label: "Service or repair" }, { value: "other", label: "Other" }]} />
        <Field name="startsAt" label="From" type="datetime-local" min={now} required />
        <Field name="endsAt" label="Until" type="datetime-local" min={now} required />
        <Field name="reason" label="Note" hint="Only your team sees this." className="sm:col-span-2" required />
      </div>
    </ActionForm>
  );
}
