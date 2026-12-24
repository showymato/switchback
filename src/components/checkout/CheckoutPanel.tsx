"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPaymentOrderAction } from "@/server/actions/booking";
import type { BookingStatus } from "@/db/schema";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void; on(event: string, handler: () => void): void };
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const card = "rounded-[10px] bg-ivory p-6 ring-1 ring-asphalt/[0.08]";
const cta = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-expedition px-5 text-[15px] font-semibold text-asphalt hover:bg-[#f07a4b] disabled:opacity-60";

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      script.remove();
      reject(new Error("The payment window didn’t load. Check your connection, turn off any ad blocker for this page and try again."));
    };
    const timer = setTimeout(fail, 20_000);
    script.src = SCRIPT;
    script.onload = () => {
      clearTimeout(timer);
      if (window.Razorpay) resolve();
      else fail();
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    document.head.appendChild(script);
  });
}

export function CheckoutPanel({
  bookingId,
  status,
  holdExpiresAt,
  isSandbox,
  totalLabel,
  vehicleHref,
  driver,
}: {
  bookingId: string;
  status: BookingStatus;
  holdExpiresAt: string | null;
  isSandbox: boolean;
  totalLabel: string;
  vehicleHref: string;
  driver: { name: string; phone: string; email: string };
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [phase, setPhase] = useState<"idle" | "sandbox" | "paying" | "checking">("idle");
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const done = !["pending_checkout", "awaiting_payment", "payment_failed", "cancelled", "expired", "draft"].includes(status);

  useEffect(() => {
    if (!holdExpiresAt || done) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.round((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [holdExpiresAt, done]);

  // Only the server can say a booking is paid, so after paying we ask it again until it does.
  useEffect(() => {
    if (phase !== "checking" || done) return;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= 20) clearInterval(id);
    }, 3000);
    return () => clearInterval(id);
  }, [phase, done, router]);

  if (done) {
    const booked = status === "confirmed" || status === "pending_partner_confirmation";
    return (
      <div className="rounded-[10px] bg-alpine p-6 text-ivory" role="status">
        <CheckCircle2 className="size-7 text-[#9fd8a8]" aria-hidden />
        <p className="mt-3 font-heading text-[22px]">{booked ? "You’re booked." : "This booking has moved on."}</p>
        {booked && <p className="mt-1 text-[14.5px] text-ivory/80">{isSandbox ? "Test booking: the payment was simulated and no money moved." : "We have your payment and the vehicle is reserved for you."}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {booked && (
            <Link href={`/account/bookings/${bookingId}/pass`} className="inline-flex h-11 items-center rounded-[6px] bg-expedition px-5 text-[15px] font-semibold text-asphalt hover:bg-[#f07a4b]">
              Open rental pass
            </Link>
          )}
          <Link href={`/account/bookings/${bookingId}`} className="inline-flex h-11 items-center rounded-[6px] bg-ivory/10 px-5 text-[15px] font-medium text-ivory hover:bg-ivory/20">
            Booking details
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "checking") {
    return (
      <div className={card} role="status">
        <Loader2 className="size-6 animate-spin text-alpine" aria-hidden />
        <p className="mt-3 font-heading text-[20px]">Confirming your payment</p>
        <p className="mt-1 text-[14.5px] text-olive-ink">This usually takes a few seconds. If you’ve paid, don’t pay again. You can close this page: we’ll update your booking and message you.</p>
        <Link href={`/account/bookings/${bookingId}`} className="mt-4 inline-block text-[14px] underline">Go to the booking</Link>
      </div>
    );
  }

  if (status === "cancelled" || status === "expired" || secondsLeft === 0) {
    return (
      <div className={card} role="alert">
        <p className="flex items-center gap-2 font-heading text-[20px]"><XCircle className="size-5 text-expedition-ink" aria-hidden /> {status === "cancelled" ? "Booking cancelled" : "Your hold has ended"}</p>
        <p className="mt-2 text-[14.5px] text-olive-ink">Nothing more will be charged. If you already paid, we’ll match the payment and either confirm or refund it.</p>
        <Link href={vehicleHref} className={`${cta} mt-5`}>Choose dates again</Link>
      </div>
    );
  }

  const start = () =>
    startTransition(async () => {
      setError(null);
      const result = await createPaymentOrderAction(bookingId);
      if (!result.ok) return setError(result.error);
      const order = result.data;
      if (order.isSandbox) return setPhase("sandbox");
      try {
        await loadRazorpay();
      } catch (err) {
        return setError((err as Error).message);
      }
      setPhase("paying");
      const checkout = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: "GOibex",
        description: `Booking ${order.reference}`,
        prefill: { name: driver.name, contact: driver.phone, email: driver.email },
        theme: { color: "#2f4a3f" },
        handler: async (response: RazorpayResponse) => {
          setPhase("checking");
          // If this call fails, the webhook still confirms the booking, so the page just keeps checking.
          await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(response) }).catch(() => null);
          router.refresh();
        },
        modal: {
          ondismiss: () => {
            setPhase((p) => (p === "paying" ? "idle" : p));
            router.refresh();
          },
        },
      });
      checkout.open();
    });

  const simulate = (outcome: "success" | "failure") =>
    startTransition(async () => {
      setError(null);
      const res = await fetch("/api/payments/sandbox-confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookingId, outcome }) }).catch(() => null);
      if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? "The connection dropped. Please try again.");
      else setPhase("idle");
      router.refresh();
    });

  return (
    <div className={`${card} shadow-[0_24px_60px_-28px_rgb(25_28_25/0.35)]`}>
      <h2 className="font-heading text-[20px] text-asphalt">Payment</h2>
      {secondsLeft != null && <HoldTimer secondsLeft={secondsLeft} />}
      {(error || status === "payment_failed") && (
        <p role="alert" className="mt-4 text-[14px] text-expedition-ink">
          {error ?? "That payment didn’t go through. You can try again while the vehicle is held."}
        </p>
      )}
      {phase === "sandbox" ? (
        <div className="mt-5 space-y-3">
          <p className="rounded-[8px] border border-dashed border-expedition/60 bg-expedition/[0.06] p-4 text-[13.5px] text-asphalt/85">
            <strong>Test mode, no money moves.</strong> Payments aren’t connected on this copy of the site, so choose what the payment provider would have answered.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-11" onClick={() => simulate("success")} disabled={isPending}>Simulate success</Button>
            <Button className="h-11" variant="outline" onClick={() => simulate("failure")} disabled={isPending}>Simulate failure</Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={start} disabled={isPending || phase === "paying"} className={`${cta} mt-5`}>
          {isPending || phase === "paying" ? <Loader2 className="size-4 animate-spin" aria-label="Opening payment" /> : `${status === "payment_failed" ? "Try again: pay" : "Pay"} ${totalLabel}`}
        </button>
      )}
    </div>
  );
}

/** The hold as a draining ring, plus a spoken reminder once a minute. */
function HoldTimer({ secondsLeft }: { secondsLeft: number }) {
  const pct = Math.min(1, secondsLeft / (15 * 60));
  const r = 18;
  const c = 2 * Math.PI * r;
  const m = Math.floor(secondsLeft / 60);
  return (
    <div className="mt-4 flex items-center gap-3 rounded-[8px] bg-ivory-deep p-3">
      <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-asphalt/10" />
        <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className={secondsLeft < 120 ? "text-expedition" : "text-alpine"} />
      </svg>
      <div>
        <p className="font-mono text-[18px] tabular text-asphalt">{m}:{String(secondsLeft % 60).padStart(2, "0")}</p>
        <p className="text-[12.5px] text-olive-ink">Vehicle held for you while you pay</p>
      </div>
      <span className="sr-only" aria-live="polite">{secondsLeft % 60 === 0 ? `${m} minutes left on your hold` : ""}</span>
    </div>
  );
}
