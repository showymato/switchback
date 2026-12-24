"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ActionForm, CheckField, Field } from "@/components/forms/ActionForm";
import { safeNextPath } from "@/lib/safe-next";
import { acceptInviteAction, logIn, requestPasswordResetAction, resetPasswordAction, signUpCustomer, verifyEmailAction } from "@/server/actions/auth";

const link = "text-primary underline underline-offset-4";

/** Carries the page someone came from (such as a vehicle with dates chosen) through sign-in. */
function useNext() {
  const next = useSearchParams().get("next");
  return { target: safeNextPath(next), suffix: next ? `?next=${encodeURIComponent(next)}` : "" };
}

export function LoginForm() {
  const router = useRouter();
  const { target, suffix } = useNext();
  return (
    <>
      <ActionForm action={logIn} submit="Log in" pendingLabel="Logging in…" onDone={() => router.push(target)}>
        <Field name="email" label="Email" type="email" autoComplete="email" required />
        <Field name="password" label="Password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="mt-5 text-sm text-muted-foreground">
        <Link href="/forgot-password" className={link}>Forgot your password?</Link>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        New here? <Link href={`/signup${suffix}`} className={link}>Create an account</Link>
      </p>
    </>
  );
}

export function SignupForm() {
  const router = useRouter();
  const { target, suffix } = useNext();
  return (
    <>
      <ActionForm action={signUpCustomer} submit="Create account" pendingLabel="Creating account…" onDone={() => router.push(target)}>
        <Field name="fullName" label="Full name" autoComplete="name" required />
        <Field name="email" label="Email" type="email" autoComplete="email" required />
        <Field name="phone" label="Phone" type="tel" autoComplete="tel" required />
        <Field name="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters" minLength={10} required />
        <CheckField name="acceptTerms">
          I have read and accept the <Link href="/terms" target="_blank" className={link}>terms and conditions</Link> and the <Link href="/privacy" target="_blank" className={link}>privacy policy</Link>
        </CheckField>
      </ActionForm>
      <p className="mt-5 text-sm text-muted-foreground">
        Already have an account? <Link href={`/login${suffix}`} className={link}>Log in</Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status" className="text-sm">If that email has an account, a link is on its way. It works for one hour. Check your spam folder too.</p>;
  return (
    <ActionForm action={requestPasswordResetAction} submit="Send reset link" pendingLabel="Sending…" onDone={() => setSent(true)}>
      <Field name="email" label="Email" type="email" autoComplete="email" required />
    </ActionForm>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <p role="status" className="text-sm">
        Your password is changed and every device was signed out. <Link href="/login" className={link}>Log in</Link>
      </p>
    );
  }
  return (
    <ActionForm action={resetPasswordAction} submit="Change password" onDone={() => setDone(true)}>
      <input type="hidden" name="token" value={token} />
      <Field name="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters" minLength={10} required />
    </ActionForm>
  );
}

/** A button rather than an automatic check, so mail scanners that open links can't use the token up. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  if (done) return <p role="status" className="text-sm">Your email is confirmed. <Link href="/account" className={link}>Go to your account</Link></p>;
  return (
    <ActionForm action={verifyEmailAction} submit="Confirm my email" pendingLabel="Confirming…" onDone={() => setDone(true)}>
      <input type="hidden" name="token" value={token} />
    </ActionForm>
  );
}

export function JoinForm({ token }: { token: string }) {
  const router = useRouter();
  return (
    <ActionForm action={acceptInviteAction} submit="Join" pendingLabel="Joining…" onDone={() => router.push("/partner/dashboard")}>
      <input type="hidden" name="token" value={token} />
      <Field name="fullName" label="Full name" autoComplete="name" required />
      <Field name="phone" label="Phone" type="tel" autoComplete="tel" required />
      <Field name="password" label="Choose a password" type="password" autoComplete="new-password" hint="At least 10 characters" minLength={10} required />
    </ActionForm>
  );
}
