"use client";

import { useState } from "react";
import { ActionForm, Field, SelectField, TextField } from "@/components/forms/ActionForm";
import { Button } from "@/components/ui/button";
import { REVIEW_ASPECTS } from "@/lib/reviews";
import type { ActionResult } from "@/server/actions/auth";
import { acknowledgeInspectionAction, raiseDisputeAction, respondToChargeAction, submitReviewAction } from "@/server/actions/customerBooking";

const STARS = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} out of 5` }));

export function ReviewForm({ bookingId, review }: { bookingId: string; review?: { rating: number; comment: string | null; aspects: Record<string, number> } }) {
  return (
    <ActionForm action={submitReviewAction} submit={review ? "Update review" : "Publish review"} success="Thank you. Your review is saved">
      <input type="hidden" name="bookingId" value={bookingId} />
      <SelectField name="rating" label="Overall" options={STARS} empty="Choose a rating" defaultValue={review ? String(review.rating) : ""} required />
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {REVIEW_ASPECTS.map((a) => (
          <SelectField key={a.key} name={`aspect_${a.key}`} label={a.label} options={STARS} empty="Skip" defaultValue={review?.aspects[a.key] ? String(review.aspects[a.key]) : ""} />
        ))}
      </div>
      <TextField name="comment" label="What should other travellers know?" hint="Your first name is shown. Leave out phone numbers and other personal details." maxLength={2000} defaultValue={review?.comment ?? undefined} />
    </ActionForm>
  );
}

export function DisputeForm({ bookingId }: { bookingId: string }) {
  return (
    <ActionForm action={raiseDisputeAction} submit="Send report" pendingLabel="Sending…" success="Reported. We’ll look into it" reset>
      <input type="hidden" name="bookingId" value={bookingId} />
      <TextField name="summary" label="What went wrong?" hint="GOibex and the rental partner both see this." maxLength={4000} required />
    </ActionForm>
  );
}

export function AcknowledgeForm({ bookingId, inspectionId }: { bookingId: string; inspectionId: string }) {
  return (
    <div className="mt-5 border-t border-border pt-5">
      <ActionForm action={acknowledgeInspectionAction} submit="Confirm I’ve checked this" success="Confirmed">
        <input type="hidden" name="bookingId" value={bookingId} />
        <input type="hidden" name="inspectionId" value={inspectionId} />
        <Field name="comment" label="Anything missing or wrong?" hint="Write it here before you confirm. It stays on the record." maxLength={1000} />
      </ActionForm>
    </div>
  );
}

export function ChargeResponse({ bookingId, chargeId, amount }: { bookingId: string; chargeId: string; amount: string }) {
  const [decision, setDecision] = useState<"accept" | "dispute" | null>(null);
  if (!decision) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => setDecision("accept")}>Accept</Button>
        <Button type="button" variant="outline" onClick={() => setDecision("dispute")}>Dispute</Button>
      </div>
    );
  }
  return (
    <div className="rounded-[8px] border border-border p-4">
      <ActionForm
        action={respondToChargeAction as (prev: ActionResult | null, data: FormData) => Promise<ActionResult>}
        submit={decision === "accept" ? `Accept ${amount} deduction` : "Send dispute"}
        success={decision === "accept" ? "Accepted" : "Sent to GOibex for a decision"}
      >
        <input type="hidden" name="bookingId" value={bookingId} />
        <input type="hidden" name="chargeId" value={chargeId} />
        <input type="hidden" name="decision" value={decision} />
        {decision === "accept" ? (
          <p className="text-sm">{amount} will be taken from your deposit and paid to the partner. You can’t undo this.</p>
        ) : (
          <TextField name="note" label="Why do you disagree?" hint="GOibex compares the pickup and return records and decides." maxLength={2000} required />
        )}
      </ActionForm>
      <button type="button" onClick={() => setDecision(null)} className="mt-3 text-sm text-muted-foreground underline">Go back</button>
    </div>
  );
}
