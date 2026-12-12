"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPaymentOrderAction } from "@/server/actions/booking";
import type { BookingStatus } from "@/db/schema";

interface ExistingPayment {
  status: string;
  isSandbox: boolean;
  orderId: string;
}

export function CheckoutPanel({
  bookingId,
  status,
  holdExpiresAt,
  existingPayment,
}: {
  bookingId: string;
  status: BookingStatus;
  holdExpiresAt: string | null;
  existingPayment: ExistingPayment | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<"success" | "failure" | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [sandboxOrder, setSandboxOrder] = useState(
    existingPayment && existingPayment.isSandbox && existingPayment.status !== "captured" ? existingPayment : null
  );
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!holdExpiresAt || status === "confirmed") return;
    const tick = () => setSecondsLeft(Math.max(0, Math.round((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [holdExpiresAt, status]);

  if (status === "confirmed") {
    return (
      <div className="rounded-[10px] bg-alpine p-6 text-ivory">
        <CheckCircle2 className="size-7 text-[#9fd8a8]" aria-hidden />
        <p className="mt-3 font-heading text-[22px]">You&apos;re booked.</p>
        <p className="mt-1 text-[14.5px] text-ivory/80">
          {existingPayment?.isSandbox
            ? "Test-mode booking: the payment was simulated, no money moved."
            : "Payment captured. The vehicle is reserved for you."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/account/bookings/${bookingId}/pass`}
            className="inline-flex h-11 items-center rounded-[6px] bg-expedition px-5 text-[15px] font-semibold text-asphalt hover:bg-[#f07a4b]"
          >
            Open rental pass
          </Link>
          <Link
            href={`/account/bookings/${bookingId}`}
            className="inline-flex h-11 items-center rounded-[6px] bg-ivory/10 px-5 text-[15px] font-medium text-ivory hover:bg-ivory/20"
          >
            Booking details
          </Link>
        </div>
      </div>
    );
  }

  if (status === "cancelled" || status === "expired") {
    return (
      <div className="flex items-start gap-3 rounded-[10px] border border-destructive/30 bg-destructive/5 p-6">
        <XCircle className="mt-0.5 h-5 w-5 text-destructive" />
        <div>
          <p className="font-medium text-foreground">
            {status === "expired" ? "This hold has expired" : "This booking was cancelled"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">You can search again to book this vehicle for your dates.</p>
          <Button render={<Link href="/vehicles" />} nativeButton={false} className="mt-3" size="sm" variant="outline">
            Search vehicles
          </Button>
        </div>
      </div>
    );
  }

  const handleProceed = () => {
    setOrderError(null);
    startTransition(async () => {
      const result = await createPaymentOrderAction(bookingId);
      if (!result.ok) {
        setOrderError(result.error);
        return;
      }
      if (result.data.isSandbox) {
        setSandboxOrder({ status: "created", isSandbox: true, orderId: result.data.orderId });
        // After a failed payment the page still holds the old status; load the new one.
        router.refresh();
      } else {
        setOrderError("Live payment checkout is not wired up in this environment (no Razorpay keys configured).");
      }
    });
  };

  const handleSandboxConfirm = async (outcome: "success" | "failure") => {
    setConfirming(outcome);
    setOrderError(null);
    try {
      const res = await fetch("/api/payments/sandbox-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, outcome }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      router.refresh();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirming(null);
    }
  };

  if (status === "payment_failed") {
    return (
      <div className="rounded-[10px] bg-ivory p-6 ring-1 ring-asphalt/[0.08]">
        <p className="flex items-center gap-2 text-sm text-destructive">
          <XCircle className="h-4 w-4" /> Your last payment attempt failed.
        </p>
        {orderError && <p className="mt-2 text-sm text-destructive">{orderError}</p>}
        <Button className="mt-3" onClick={handleProceed} disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Try payment again"}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] bg-ivory p-6 shadow-[0_24px_60px_-28px_rgb(25_28_25/0.35)] ring-1 ring-asphalt/[0.08]">
      <h2 className="font-heading text-[20px] text-asphalt">Payment</h2>
      {secondsLeft != null && secondsLeft > 0 && <HoldTimer secondsLeft={secondsLeft} />}
      {secondsLeft === 0 && (
        <p role="alert" className="mt-4 text-[14px] text-expedition-ink">Your hold has expired. Refresh this page to check whether the vehicle is still free.</p>
      )}

      {orderError && (
        <p role="alert" className="mt-4 text-[14px] text-expedition-ink">
          {orderError}
        </p>
      )}

      {!sandboxOrder ? (
        <button
          type="button"
          onClick={handleProceed}
          disabled={isPending || secondsLeft === 0}
          className="mt-5 flex h-12 w-full items-center justify-center rounded-[6px] bg-expedition text-[15px] font-semibold text-asphalt hover:bg-[#f07a4b] disabled:opacity-60"
        >
          {isPending ? <Loader2 className="size-4 animate-spin" aria-label="Preparing payment" /> : "Continue to payment"}
        </button>
      ) : (
        <div className="mt-5 space-y-3">
          <div className="rounded-[8px] border border-dashed border-expedition/60 bg-expedition/[0.06] p-4 text-[13.5px] text-asphalt/85">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-expedition-ink">Test mode · no money moves</p>
            <p className="mt-1.5">
              No live payment provider is configured for this site yet, so this step simulates the provider&apos;s answer
              instead of charging a card. A booking made here is a test booking.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-11" onClick={() => handleSandboxConfirm("success")} disabled={confirming !== null}>
              {confirming === "success" ? <Loader2 className="size-4 animate-spin" /> : "Simulate success"}
            </Button>
            <Button className="h-11" variant="outline" onClick={() => handleSandboxConfirm("failure")} disabled={confirming !== null}>
              {confirming === "failure" ? <Loader2 className="size-4 animate-spin" /> : "Simulate failure"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 15-minute hold shown as a draining ring, plus a plain-text countdown for screen readers. */
function HoldTimer({ secondsLeft: raw }: { secondsLeft: number }) {
  const total = 15 * 60;
  // Clamp small server/browser clock skew so the timer never reads above 15:00.
  const secondsLeft = Math.min(raw, total);
  const pct = Math.min(1, secondsLeft / total);
  const r = 18;
  const c = 2 * Math.PI * r;
  const m = Math.floor(secondsLeft / 60);
  const sec = String(secondsLeft % 60).padStart(2, "0");
  return (
    <div className="mt-4 flex items-center gap-3 rounded-[8px] bg-ivory-deep p-3">
      <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-asphalt/10" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={secondsLeft < 120 ? "text-expedition" : "text-alpine"}
        />
      </svg>
      <div>
        <p className="font-mono text-[18px] tabular text-asphalt">
          {m}:{sec}
        </p>
        <p className="text-[12.5px] text-olive-ink">Vehicle held for you while you pay</p>
      </div>
      <span className="sr-only" aria-live="polite">
        {secondsLeft % 60 === 0 ? `${m} minutes left on your hold` : ""}
      </span>
    </div>
  );
}
