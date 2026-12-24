"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionForm, CheckField, Field, selectClass, TextField } from "@/components/forms/ActionForm";
import { FilePicker, type UploadedFile } from "@/components/files/FilePicker";
import { CHARGE_CATEGORIES, COMPUTED_CATEGORIES, type ChargeCategory } from "@/lib/deposit";
import { cn } from "@/lib/utils";
import { recordInspectionAction } from "@/server/actions/partner";

interface Claim {
  key: string;
  category: ChargeCategory;
  reason: string;
  amount: string;
  photoIds: string[];
}

const CLAIMABLE = (Object.keys(CHARGE_CATEGORIES) as ChargeCategory[]).filter((c) => !COMPUTED_CATEGORIES.includes(c));

export function InspectionForm({
  bookingId,
  type,
  accessories,
  depositLabel,
}: {
  bookingId: string;
  type: "handover" | "return";
  accessories: { key: string; label: string }[];
  depositLabel?: string;
}) {
  const [photos, setPhotos] = useState<UploadedFile[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const change = (key: string, patch: Partial<Claim>) => setClaims((all) => all.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  return (
    <ActionForm action={recordInspectionAction} submit={type === "handover" ? "Confirm handover" : "Confirm return"} success={type === "handover" ? "Vehicle handed over" : "Return recorded"} className="space-y-5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="type" value={type} />
      <FilePicker name="photoIds" label="Photos: front, back and both sides, plus any marks (at least 4)" fields={{ purpose: "inspection", bookingId }} max={20} camera onChange={setPhotos} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="odometerReading" label="Odometer (km)" type="number" inputMode="numeric" min={0} required />
        <Field name="fuelOrChargeLevelPercent" label="Fuel or charge (%)" type="number" inputMode="numeric" min={0} max={100} required />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">{type === "handover" ? "Given with the vehicle" : "Returned with the vehicle"}</legend>
        <div className="grid sm:grid-cols-2">
          {accessories.map((a) => (
            <CheckField key={a.key} name={`accessory_${a.key}`}>{a.label}</CheckField>
          ))}
        </div>
      </fieldset>
      <TextField name="conditionNotes" label="Condition notes" hint="Write down existing scratches and dents." />
      {type === "handover" && <CheckField name="licenceSeen">I checked the driver’s original licence and it matches the booking</CheckField>}

      {type === "return" && (
        <fieldset className="border-t border-border pt-5">
          <legend className="float-left text-sm font-medium">Deductions from the deposit</legend>
          <p className="clear-both pt-1 text-sm text-muted-foreground">
            Only if something is wrong. The customer can accept or dispute each one. Extra kilometres and late return are worked out for you.
            {depositLabel && ` Deposit held: ${depositLabel}.`}
          </p>
          <ul className="mt-4 space-y-4">
            {claims.map((claim, n) => (
              <li key={claim.key} className="space-y-3 rounded-[8px] border border-border p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm">
                    <span>Reason type</span>
                    <select className={selectClass} value={claim.category} onChange={(e) => change(claim.key, { category: e.target.value as ChargeCategory })}>
                      {CLAIMABLE.map((c) => (
                        <option key={c} value={c}>{CHARGE_CATEGORIES[c].label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span>Amount (₹)</span>
                    <Input type="number" inputMode="numeric" min={1} value={claim.amount} onChange={(e) => change(claim.key, { amount: e.target.value })} />
                  </label>
                </div>
                <label className="block space-y-1.5 text-sm">
                  <span>What happened</span>
                  <Input value={claim.reason} maxLength={500} onChange={(e) => change(claim.key, { reason: e.target.value })} />
                </label>
                <div>
                  <p className="text-sm">Photos that show it</p>
                  {photos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Add photos above first.</p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {photos.map((p, i) => {
                        const on = claim.photoIds.includes(p.id);
                        return (
                          <li key={p.id}>
                            <button type="button" aria-pressed={on} aria-label={`Photo ${i + 1} for deduction ${n + 1}`} onClick={() => change(claim.key, { photoIds: on ? claim.photoIds.filter((x) => x !== p.id) : [...claim.photoIds, p.id] })} className={cn("size-14 overflow-hidden rounded-[6px] ring-offset-2", on ? "ring-2 ring-expedition" : "opacity-60")}>
                              {/* eslint-disable-next-line @next/next/no-img-element -- private file */}
                              <img src={p.url} alt="" className="size-full object-cover" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setClaims((all) => all.filter((c) => c.key !== claim.key))}>
                  <Trash2 aria-hidden /> Remove
                </Button>
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" className="mt-4" disabled={claims.length >= 8} onClick={() => setClaims((all) => [...all, { key: crypto.randomUUID(), category: "damage", reason: "", amount: "", photoIds: [] }])}>
            <Plus aria-hidden /> Add a deduction
          </Button>
          <input type="hidden" name="claims" value={claims.length ? JSON.stringify(claims.map((c) => ({ category: c.category, reason: c.reason, amountRupees: Number(c.amount), photoIds: c.photoIds }))) : ""} />
        </fieldset>
      )}
    </ActionForm>
  );
}
