import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { adminAuditLogs, legalDocuments, type AcceptedDocument } from "@/db/schema";
import { POLICY_BY_SLUG } from "@/content/legal";
import { getBusiness, type BusinessSettings } from "./settings";

export class LegalError extends Error {}

export interface PolicyView {
  slug: string;
  title: string;
  body: string;
  version: number;
  status: "draft" | "approved";
  effectiveAt: Date | null;
  hash: string;
}

const hash = (body: string) => crypto.createHash("sha256").update(body).digest("hex");

const TOKEN = /\{\{(\w+)\}\}/g;

export function fillTokens(body: string, business: BusinessSettings) {
  return body.replace(TOKEN, (_, key: string) => business[key as keyof BusinessSettings] || "[not yet provided]");
}

export function missingTokens(body: string, business: BusinessSettings): string[] {
  return [...new Set([...body.matchAll(TOKEN)].map((m) => m[1]))].filter((k) => !business[k as keyof BusinessSettings]);
}

export const getLatestApproved = cache(async () => {
  const rows = await db.select().from(legalDocuments).where(eq(legalDocuments.status, "approved"));
  return new Map(rows.map((r) => [r.slug, r]));
});

/** The approved version if there is one; otherwise the working draft, labelled as a draft. */
export async function getPolicy(slug: string): Promise<PolicyView | null> {
  const draft = POLICY_BY_SLUG[slug];
  if (!draft) return null;
  const approved = (await getLatestApproved()).get(slug);
  if (approved) {
    return { slug, title: approved.title, body: approved.body, version: approved.version, status: "approved", effectiveAt: approved.effectiveAt, hash: approved.contentHash };
  }
  const body = fillTokens(draft.body.trim(), await getBusiness());
  return { slug, title: draft.title, body, version: 0, status: "draft", effectiveAt: null, hash: hash(body) };
}

/** Exactly which texts someone is agreeing to right now. */
export async function currentDocuments(slugs: string[]): Promise<AcceptedDocument[]> {
  const views = await Promise.all(slugs.map(getPolicy));
  return views.filter((v) => v !== null).map(({ slug, version, hash, status }) => ({ slug, version, hash, status }));
}

export async function getPolicyHistory(slug: string) {
  return db.select().from(legalDocuments).where(eq(legalDocuments.slug, slug)).orderBy(desc(legalDocuments.version));
}

/**
 * Freezes a text as the next version. The admin states who reviewed it; the software only
 * records that statement and never claims a review happened by itself.
 */
export async function approvePolicy(input: { slug: string; body: string; reviewedBy: string; changeNote: string; adminId: string }) {
  const draft = POLICY_BY_SLUG[input.slug];
  if (!draft) throw new LegalError("Unknown policy.");
  const business = await getBusiness();
  const missing = missingTokens(input.body, business);
  if (missing.length > 0) throw new LegalError(`Fill these in under Settings first: ${missing.join(", ")}.`);
  const body = fillTokens(input.body.replace(/\r\n/g, "\n").trim(), business);
  if (/must be (settled|confirmed) in legal review|need(s)? to be settled in legal review|once they have been confirmed in legal review/i.test(body)) {
    throw new LegalError("This text still says something must be settled in legal review. Replace those sentences with the reviewed wording first.");
  }

  await db.transaction(async (tx) => {
    const [last] = await tx
      .select({ version: legalDocuments.version })
      .from(legalDocuments)
      .where(eq(legalDocuments.slug, input.slug))
      .orderBy(desc(legalDocuments.version))
      .limit(1);
    const version = (last?.version ?? 0) + 1;
    await tx
      .update(legalDocuments)
      .set({ status: "superseded" })
      .where(and(eq(legalDocuments.slug, input.slug), eq(legalDocuments.status, "approved")));
    const now = new Date();
    // unique(slug, version) stops two admins approving the same version number at once.
    const [row] = await tx
      .insert(legalDocuments)
      .values({
        slug: input.slug,
        version,
        title: draft.title,
        body,
        contentHash: hash(body),
        status: "approved",
        changeNote: input.changeNote,
        reviewedBy: input.reviewedBy,
        approvedByUserId: input.adminId,
        approvedAt: now,
        effectiveAt: now,
        createdByUserId: input.adminId,
      })
      .returning({ id: legalDocuments.id });
    await tx.insert(adminAuditLogs).values({
      actorUserId: input.adminId,
      action: "policy.approve",
      targetType: "legal_document",
      targetId: row.id,
      metadata: { slug: input.slug, version, reviewedBy: input.reviewedBy },
    });
  });
}
