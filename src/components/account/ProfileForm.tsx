"use client";

import { ActionForm, CheckField, Field } from "@/components/forms/ActionForm";
import { changePasswordAction } from "@/server/actions/auth";
import { updateProfileAction } from "@/server/actions/profile";

export function ProfileForm(p: { fullName: string; phone: string; drivingLicenceNumber: string; emergencyContactName: string; emergencyContactPhone: string; notificationEmail: boolean }) {
  return (
    <ActionForm action={updateProfileAction} submit="Save changes" success="Profile saved">
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field name="fullName" label="Full name" defaultValue={p.fullName} autoComplete="name" required />
        <Field name="phone" label="Phone" type="tel" defaultValue={p.phone} autoComplete="tel" required />
        <Field name="drivingLicenceNumber" label="Driving licence number" hint="Optional. Fills in your next booking." defaultValue={p.drivingLicenceNumber} className="sm:col-span-2" />
        <Field name="emergencyContactName" label="Emergency contact" hint="Someone we could call after an accident" defaultValue={p.emergencyContactName} />
        <Field name="emergencyContactPhone" label="Their phone" type="tel" defaultValue={p.emergencyContactPhone} />
      </div>
      <CheckField name="notificationEmail" defaultChecked={p.notificationEmail}>
        Email me optional updates. Booking, payment and safety messages are always sent.
      </CheckField>
    </ActionForm>
  );
}

export function PasswordForm() {
  return (
    <ActionForm action={changePasswordAction} submit="Change password" success="Password changed. Other devices were signed out" reset>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field name="currentPassword" label="Current password" type="password" autoComplete="current-password" required />
        <Field name="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters" minLength={10} required />
      </div>
    </ActionForm>
  );
}
