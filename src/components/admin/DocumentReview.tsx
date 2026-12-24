import { StatusBadge } from "@/components/dashboard/ui";
import { ActionForm, Field } from "@/components/forms/ActionForm";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { DOCUMENT_TYPES } from "@/lib/documents";
import { formatDateIst } from "@/lib/format";
import { reviewDocumentAction } from "@/server/actions/admin";

interface Doc {
  id: string;
  documentType: string;
  fileKey: string;
  fileName: string;
  status: string;
  reviewNotes: string | null;
  expiresOn: Date | null;
}

/** Every uploaded document with its file, and the decision controls while it is waiting. */
export function DocumentReview({ docs, owner, required }: { docs: Doc[]; owner: "partner" | "vehicle"; required: string[] }) {
  const missing = required.filter((type) => !docs.some((d) => d.documentType === type));
  return (
    <div>
      {missing.length > 0 && <p className="mb-4 text-sm text-destructive">Not uploaded yet: {missing.map((t) => DOCUMENT_TYPES[t]?.label ?? t).join(", ")}</p>}
      {docs.length === 0 && missing.length === 0 && <p className="text-sm text-muted-foreground">No documents uploaded.</p>}
      <ul className="divide-y divide-border">
        {docs.map((d) => {
          const type = DOCUMENT_TYPES[d.documentType];
          const expired = d.status === "approved" && d.expiresOn && d.expiresOn < new Date();
          return (
            <li key={d.id} className="space-y-3 py-4 first:pt-0">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium">{type?.label ?? d.documentType}</span>
                <StatusBadge status={expired ? "expired" : d.status} />
                <a href={`/api/files/${d.fileKey}`} target="_blank" rel="noreferrer" className="underline">{d.fileName}</a>
                {d.expiresOn && <span className="text-muted-foreground">Valid until {formatDateIst(d.expiresOn)}</span>}
              </div>
              {d.reviewNotes && <p className="text-sm text-muted-foreground">{d.reviewNotes}</p>}
              {d.status === "pending" && (
                <div className="flex flex-wrap items-end gap-3">
                  <ActionForm action={reviewDocumentAction} submit="Approve" size="sm" success="Document approved" className="flex flex-wrap items-end gap-3 space-y-0">
                    <input type="hidden" name="documentId" value={d.id} />
                    <input type="hidden" name="owner" value={owner} />
                    <input type="hidden" name="decision" value="approve" />
                    {type?.expires && <Field name="expiresOn" label="Expiry date on the document" type="date" required />}
                  </ActionForm>
                  <ReasonButton action={reviewDocumentAction} fields={{ documentId: d.id, owner, decision: "reject" }} label="Reject" reasonLabel="What should they fix?" success="Document rejected" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
