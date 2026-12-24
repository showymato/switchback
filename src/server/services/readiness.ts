import { cache } from "react";
import { isProduction } from "@/lib/env";
import { getLatestApproved } from "./legal";
import { MANDATORY_POLICIES, POLICY_BY_SLUG } from "@/content/legal";
import { getBusiness, getOperations } from "./settings";

export interface ReadinessCheck {
  key: string;
  label: string;
  ok: boolean;
  /** Bookings stay closed in production until every blocking check passes. */
  blocking: boolean;
  fix: string;
}

const has = (...names: string[]) => names.every((n) => Boolean(process.env[n]));

/** Names what is missing, never the value of anything that is set. */
export async function getReadiness(): Promise<ReadinessCheck[]> {
  const [business, approved] = await Promise.all([getBusiness(), getLatestApproved()]);
  const live = (process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_live_");
  const secret = process.env.AUTH_SECRET ?? "";
  const checks: ReadinessCheck[] = [
    { key: "business", label: "Legal name and registered address", ok: Boolean(business.legalName && business.registeredAddress), blocking: true, fix: "Enter them in Admin › Settings." },
    { key: "support", label: "Support email, phone and hours", ok: Boolean(business.supportEmail && business.supportPhone && business.supportHours), blocking: true, fix: "Enter them in Admin › Settings." },
    { key: "grievance", label: "Grievance officer name, designation and contact", ok: Boolean(business.grievanceName && business.grievanceDesignation && business.grievanceEmail), blocking: true, fix: "Enter them in Admin › Settings." },
    { key: "payments", label: "Razorpay keys and webhook secret", ok: has("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"), blocking: true, fix: "Set the three RAZORPAY_ variables in Vercel." },
    { key: "payments-live", label: "Razorpay is in live mode", ok: live, blocking: true, fix: "Use live keys once Razorpay has activated the account." },
    { key: "storage", label: "Private file storage", ok: has("BLOB_READ_WRITE_TOKEN"), blocking: true, fix: "Connect a private Vercel Blob store." },
    { key: "email", label: "Outbound email", ok: has("RESEND_API_KEY", "EMAIL_FROM") && !/example\.com/.test(process.env.EMAIL_FROM ?? ""), blocking: true, fix: "Set RESEND_API_KEY and a verified EMAIL_FROM." },
    { key: "auth", label: "Session secret", ok: secret.length >= 32, blocking: true, fix: "Set AUTH_SECRET to 32 or more random characters." },
    { key: "url", label: "Public site address", ok: /^https:\/\//.test(process.env.NEXT_PUBLIC_APP_URL ?? ""), blocking: true, fix: "Set NEXT_PUBLIC_APP_URL to the https:// address." },
  ];
  for (const slug of MANDATORY_POLICIES) {
    checks.push({
      key: `policy-${slug}`,
      label: `${POLICY_BY_SLUG[slug].title} approved`,
      ok: approved.has(slug),
      blocking: true,
      fix: "Have it reviewed, then approve a version in Admin › Policies.",
    });
  }
  checks.push({ key: "gstin", label: "GSTIN recorded", ok: Boolean(business.gstin), blocking: false, fix: "Add it in Admin › Settings if the business is registered." });
  return checks;
}

export interface BookingGate {
  open: boolean;
  /** Prelaunch: people can browse and register interest, but nobody can reserve or pay. */
  prelaunch: boolean;
}

/**
 * The one answer to "can a customer book right now?". Outside production the sandbox journey is
 * always available. In production it needs every blocking check and the admin's explicit switch.
 */
export const getBookingGate = cache(async (): Promise<BookingGate> => {
  if (!isProduction()) return { open: true, prelaunch: false };
  const ops = await getOperations();
  if (!ops.bookingsEnabled) return { open: false, prelaunch: true };
  const open = (await getReadiness()).every((c) => c.ok || !c.blocking);
  return { open, prelaunch: !open };
});

export const BOOKINGS_CLOSED_MESSAGE =
  "Bookings aren’t open yet. You can browse vehicles and ask us to tell you when they open.";
