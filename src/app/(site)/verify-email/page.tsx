import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { VerifyEmailForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPage title="Confirm your email">
      {typeof token === "string" && token.length >= 20 ? <VerifyEmailForm token={token} /> : <p className="text-sm">This link is incomplete. Open it again from the email.</p>}
    </AuthPage>
  );
}
