import { z } from "zod";
import { PartnerAccessError } from "@/server/partnerAccess";
import { BookingError } from "@/server/services/booking";
import { InvalidTransitionError } from "@/server/services/bookingStateMachine";
import { CancellationError } from "@/server/services/cancellation";
import { DepositError } from "@/server/services/deposits";
import { UploadError } from "@/server/services/images";
import { LegalError } from "@/server/services/legal";
import { PaymentError } from "@/server/services/payments";
import { PaymentsUnavailableError } from "@/server/services/paymentProvider";
import { PricingError } from "@/server/services/pricing";
import { RefundError } from "@/server/services/refunds";
import { StorageUnavailableError } from "@/server/services/storage";
import type { ActionResult } from "./auth";

/** A rule was broken in a way worth telling the user about in these words. */
export class FormError extends Error {}

const SAFE = [
  FormError, PartnerAccessError, BookingError, InvalidTransitionError, CancellationError, DepositError, UploadError,
  LegalError, PaymentError, PaymentsUnavailableError, PricingError, RefundError, StorageUnavailableError,
];

/** Runs an action body; expected errors become a message, anything else still surfaces as a bug. */
export async function attempt<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (err) {
    if (SAFE.some((type) => err instanceof type)) return { ok: false, error: (err as Error).message };
    throw err;
  }
}

/** Blank inputs submit as ""; dropping them keeps optional numbers empty instead of 0. */
export function filled(formData: FormData) {
  return Object.fromEntries([...formData.entries()].filter(([, v]) => v !== ""));
}

export function invalid(error: z.ZodError): { ok: false; error: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: error.issues.length === 1 ? error.issues[0].message : "Please fix the highlighted fields.", fieldErrors };
}

export const phoneField = z.string().trim().regex(/^[+]?[0-9\s-]{8,15}$/, "Enter a valid phone number");
export const passwordField = z.string().min(10, "Use at least 10 characters").max(200);
