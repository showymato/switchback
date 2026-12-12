"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-asphalt/15 px-3.5 text-[14px] font-medium text-asphalt hover:border-asphalt/40 print:hidden"
    >
      <Printer className="size-4" aria-hidden /> Print or save as PDF
    </button>
  );
}
