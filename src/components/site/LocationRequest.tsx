"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, CheckField, Field, SelectField, TextField } from "@/components/forms/ActionForm";
import { requestLocationAction } from "@/server/actions/support";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/search";
import type { Town } from "@/lib/himachal";
import { LOCATION_CONSENT } from "@/lib/consent";
import { cn } from "@/lib/utils";

const KINDS = [
  { value: "notify", label: "Tell me when it opens" },
  { value: "vehicle_request", label: "Request a vehicle" },
] as const;

/** For a town with nothing to book: leave an email, or say what is needed and when. */
export function LocationRequest({ town, category, startsOn, endsOn }: { town: Town; category?: Category; startsOn?: string; endsOn?: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("notify");
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status" className="text-[15px] leading-relaxed text-asphalt">
        Saved. We’ll email you if a vehicle opens in {town}. This isn’t a booking, so keep your other options open.
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`What would you like for ${town}?`}>
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            aria-pressed={kind === k.value}
            onClick={() => setKind(k.value)}
            className={cn("h-11 rounded-[6px] border px-4 text-[14px] font-medium", kind === k.value ? "border-alpine bg-alpine text-ivory" : "border-asphalt/15 bg-card text-asphalt hover:border-asphalt/35")}
          >
            {k.label}
          </button>
        ))}
      </div>
      <ActionForm action={requestLocationAction} submit={kind === "notify" ? "Notify me" : "Send request"} pendingLabel="Sending…" onDone={() => setSent(true)} className="mt-5">
        <input type="hidden" name="town" value={town} />
        <input type="hidden" name="kind" value={kind} />
        <Field name="email" label="Email" type="email" autoComplete="email" required />
        {kind === "vehicle_request" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="name" label="Name (optional)" autoComplete="name" />
              <Field name="phone" label="Phone (optional)" type="tel" autoComplete="tel" />
              <Field name="startsOn" label="From (optional)" type="date" defaultValue={startsOn} />
              <Field name="endsOn" label="Until (optional)" type="date" defaultValue={endsOn} />
            </div>
            <SelectField name="category" label="Vehicle" empty="Any vehicle" defaultValue={category ?? ""} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c].many }))} />
            <TextField name="message" label="Anything else? (optional)" maxLength={1000} />
          </>
        )}
        <CheckField name="consent">
          {LOCATION_CONSENT} <Link href="/privacy" className="underline underline-offset-2">Privacy policy</Link>
        </CheckField>
      </ActionForm>
    </div>
  );
}
