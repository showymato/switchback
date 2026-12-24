import type { DocumentRow } from "@/components/partner/DocumentList";
import { documentTypesFor } from "./documents";
import { formatDateIst } from "./format";

/** Newest upload of each document type, required ones first. `docs` must be newest first. */
export function documentRows(
  owner: "partner" | "vehicle",
  required: string[],
  docs: { documentType: string; fileKey: string; fileName: string; status: string; reviewNotes: string | null; expiresOn: Date | null }[]
): DocumentRow[] {
  return documentTypesFor(owner)
    .map(({ value, label }) => {
      const doc = docs.find((d) => d.documentType === value);
      const expired = doc?.status === "approved" && doc.expiresOn && doc.expiresOn < new Date();
      return {
        type: value,
        label,
        required: required.includes(value),
        current: doc ? { fileId: doc.fileKey, fileName: doc.fileName, status: expired ? "expired" : doc.status, notes: doc.reviewNotes, expires: doc.expiresOn ? formatDateIst(doc.expiresOn) : null } : null,
      };
    })
    .sort((a, b) => Number(b.required) - Number(a.required));
}
