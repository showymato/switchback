"use client";

import { useState } from "react";
import { ActionForm, Field, SelectField, TextField } from "@/components/forms/ActionForm";
import { FilePicker } from "@/components/files/FilePicker";
import type { ActionResult } from "@/server/actions/auth";
import { createSupportCaseAction, replyToCaseAction } from "@/server/actions/support";

const CATEGORIES = [
  ["booking_issue", "A booking"],
  ["pickup_issue", "Pickup or return"],
  ["partner_no_show", "Partner didn’t turn up"],
  ["vehicle_condition", "Vehicle condition"],
  ["breakdown_or_incident", "Breakdown or accident"],
  ["payment_issue", "A payment"],
  ["refund_issue", "A refund"],
  ["deposit_issue", "My security deposit"],
  ["cancellation", "Cancelling"],
  ["document_verification", "Documents and verification"],
  ["eligibility_question", "Whether I can rent"],
  ["privacy_request", "My personal data"],
  ["complaint", "A complaint"],
  ["other", "Something else"],
].map(([value, label]) => ({ value, label }));

// On success this action redirects to the new request, so its data is never read here.
const create = createSupportCaseAction as unknown as (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export function NewCaseForm({ bookings, preset }: { bookings: { value: string; label: string }[]; preset?: { booking?: string; category?: string } }) {
  return (
    <ActionForm action={create} submit="Send request" pendingLabel="Sending…">
      <SelectField name="category" label="What is it about?" options={CATEGORIES} empty="Choose one" defaultValue={CATEGORIES.some((c) => c.value === preset?.category) ? preset?.category : ""} required />
      {bookings.length > 0 && <SelectField name="bookingId" label="Which booking?" options={bookings} empty="Not about a booking" defaultValue={preset?.booking ?? ""} />}
      <Field name="subject" label="Subject" maxLength={150} required />
      <TextField name="body" label="What happened?" rows={5} maxLength={5000} required />
      <FilePicker name="fileIds" label="Photos or documents (optional)" fields={{ purpose: "support" }} max={6} allowPdf />
    </ActionForm>
  );
}

export function ReplyForm({ caseId, reopen }: { caseId: string; reopen: boolean }) {
  // A new key after sending clears both the text and the attached files.
  const [sent, setSent] = useState(0);
  return (
    <ActionForm key={sent} action={replyToCaseAction} submit={reopen ? "Reopen and send" : "Send reply"} pendingLabel="Sending…" success="Sent" onDone={() => setSent((n) => n + 1)}>
      <input type="hidden" name="caseId" value={caseId} />
      <TextField name="body" label="Your message" rows={4} maxLength={5000} required />
      <FilePicker name="fileIds" label="Photos or documents (optional)" fields={{ purpose: "support" }} max={6} allowPdf />
    </ActionForm>
  );
}
