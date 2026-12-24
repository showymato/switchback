import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthPage";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function SignupPage() {
  return (
    <AuthPage title="Create your account" intro="Book vehicles and manage your rentals in Himachal.">
      <SignupForm />
    </AuthPage>
  );
}
