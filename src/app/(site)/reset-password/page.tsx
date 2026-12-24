import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { ResetPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPage title="Choose a new password">
      {typeof token === "string" && token.length >= 20 ? <ResetPasswordForm token={token} /> : <p className="text-sm">This link is incomplete. Open it again from the email, or ask for a new one.</p>}
    </AuthPage>
  );
}
