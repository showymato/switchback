import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { JoinForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Join your team on GOibex", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPage title="Join your team on GOibex">
      {typeof token === "string" && token.length >= 20 ? <JoinForm token={token} /> : <p className="text-sm">This invite link is incomplete. Ask the business owner to send it again.</p>}
    </AuthPage>
  );
}
