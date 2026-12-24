"use client";

import Link from "next/link";
import { ActionForm, CheckField, Field } from "@/components/forms/ActionForm";
import { applyAsPartnerAction } from "@/server/actions/partner";
import { TownSelect } from "./TownSelect";

export function ApplyForm() {
  return (
    <ActionForm action={applyAsPartnerAction} submit="Create partner account" pendingLabel="Creating account…" className="space-y-7">
      <fieldset>
        <legend className="font-heading text-lg">Your account</legend>
        <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field name="fullName" label="Your full name" autoComplete="name" required />
          <Field name="email" label="Email" type="email" autoComplete="email" required />
          <Field name="phone" label="Your phone" type="tel" autoComplete="tel" required />
          <Field name="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters" minLength={10} required />
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-heading text-lg">Your business</legend>
        <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field name="businessName" label="Business name" autoComplete="organization" className="sm:col-span-2" required />
          <Field name="contactPhone" label="Business phone" type="tel" required />
          <div className="space-y-1.5">
            <label htmlFor="city" className="text-sm font-medium">Town</label>
            <TownSelect id="city" name="city" />
          </div>
          <Field name="addressLine1" label="Business address" className="sm:col-span-2" required />
          <Field name="gstin" label="GSTIN" hint="Only if you are registered" maxLength={15} />
          <Field name="panNumber" label="Business PAN" hint="Optional" maxLength={10} />
          <Field name="rentalSchemeLicenceNumber" label="Rental licence number" hint="If you have one. You upload the licence in the next step." className="sm:col-span-2" />
        </div>
      </fieldset>
      <CheckField name="acceptTerms">
        I have read and accept the <Link href="/partner-terms" target="_blank" className="underline">partner terms</Link> and the <Link href="/privacy" target="_blank" className="underline">privacy policy</Link>
      </CheckField>
    </ActionForm>
  );
}
