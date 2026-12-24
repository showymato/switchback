import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Reset your password" intro="We’ll email you a link to choose a new one.">
      <ForgotPasswordForm />
    </AuthPage>
  );
}
