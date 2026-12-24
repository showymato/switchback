import Link from "next/link";
import { Fragment } from "react";
import { slugify } from "@/lib/policy-text";

function inline(text: string) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return <Fragment key={i}>{part}</Fragment>;
    // Only links within the site or to a named scheme; anything else stays text.
    if (m[2].startsWith("/") && !m[2].startsWith("//")) return <Link key={i} href={m[2]} className="underline underline-offset-4">{m[1]}</Link>;
    if (/^(https:|mailto:|tel:)/.test(m[2])) return <a key={i} href={m[2]} className="underline underline-offset-4">{m[1]}</a>;
    return <Fragment key={i}>{m[1]}</Fragment>;
  });
}

/** Renders the small markdown subset policies are written in. No raw HTML is ever accepted. */
export function PolicyBody({ body }: { body: string }) {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((block, i) => {
      if (block.startsWith("## ")) {
        const text = block.slice(3);
        return (
          <h2 key={i} id={slugify(text)} className="scroll-mt-[calc(var(--header-h)+1.5rem)] pt-10 font-heading text-[22px] text-asphalt first:pt-0">
            {text}
          </h2>
        );
      }
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("- "))) {
        return (
          <ul key={i} className="mt-4 list-disc space-y-2 pl-5 marker:text-expedition">
            {lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}
          </ul>
        );
      }
      return <p key={i} className="mt-4">{inline(lines.join(" "))}</p>;
    });
}
