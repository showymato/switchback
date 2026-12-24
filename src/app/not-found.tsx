import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFound() {
  // Rendered per request: a prebuilt page would carry no script nonce and its scripts would be blocked.
  await connection();
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-1 flex-col justify-center px-4 py-32 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-olive-ink">404</p>
      <h1 className="font-heading mt-3 text-[clamp(2rem,1.5rem+2vw,3rem)] text-asphalt">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-[16px] text-olive-ink">The link may be old, or the listing may have been removed.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button render={<Link href="/vehicles" />} nativeButton={false}>
          Browse vehicles
        </Button>
        <Button render={<Link href="/" />} nativeButton={false} variant="outline">
          Go to the homepage
        </Button>
      </div>
    </main>
  );
}
