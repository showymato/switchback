"use client";

import { useRouter } from "next/navigation";
import { removeFromGarage } from "@/lib/garage";

export function CompareRemove({ slug, slugs }: { slug: string; slugs: string[] }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        removeFromGarage("compare", slug);
        const rest = slugs.filter((s) => s !== slug);
        router.replace(rest.length ? `/compare?v=${rest.join(",")}` : "/compare");
      }}
      className="link-underline mt-2 text-[13px] text-olive-ink"
    >
      Remove
    </button>
  );
}
