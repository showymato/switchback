"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { ActionForm, TextField } from "@/components/forms/ActionForm";
import { reportListingAction } from "@/server/actions/support";

export function ShareButton({ title }: { title: string }) {
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch (err) {
      if ((err as Error).name !== "AbortError") toast.error("Couldn’t share. Copy the address from your browser instead.");
    }
  }
  return (
    <button type="button" onClick={share} className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-asphalt/15 px-3.5 text-[14px] font-medium text-asphalt hover:border-asphalt/40">
      <Share2 className="size-4" aria-hidden /> Share
    </button>
  );
}

export function ReportListing({ slug }: { slug: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status" className="text-[14.5px] text-asphalt">Thank you. We’ve opened a request, and you can follow it in your account under Support.</p>;
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-[14.5px] text-olive-ink underline underline-offset-4">Report this listing</summary>
      <ActionForm action={reportListingAction} submit="Send report" pendingLabel="Sending…" size="sm" variant="outline" onDone={() => setSent(true)} className="mt-3 max-w-lg">
        <input type="hidden" name="slug" value={slug} />
        <TextField name="body" label="What’s wrong with it?" hint="For example: wrong photos, different price at the counter, or an unsafe vehicle." minLength={10} maxLength={3000} required />
      </ActionForm>
    </details>
  );
}
