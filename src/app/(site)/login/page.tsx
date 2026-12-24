import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { LoginForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthPage title="Log in to GOibex" intro="For travellers, rental partners and staff.">
      <LoginForm />
    </AuthPage>
  );
}
