"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-1 flex-col justify-center px-4 py-32 sm:px-6">
      <h1 className="font-heading text-[clamp(2rem,1.5rem+2vw,3rem)] text-asphalt">This page didn&apos;t load</h1>
      <p className="mt-3 text-[16px] text-olive-ink">
        Something went wrong on our side. Try again, and if you were paying for a booking, check My bookings first.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button render={<Link href="/account/bookings" />} nativeButton={false} variant="outline">
          My bookings
        </Button>
      </div>
    </main>
  );
}
