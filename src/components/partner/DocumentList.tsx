"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StatusBadge } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/upload-client";

export interface DocumentRow {
  type: string;
  label: string;
  required: boolean;
  current: { fileId: string; fileName: string; status: string; notes: string | null; expires: string | null } | null;
}

/** Each document with its state, and one button to upload or replace it. */
export function DocumentList({ rows, purpose, vehicleId }: { rows: DocumentRow[]; purpose: "partner_document" | "vehicle_document"; vehicleId?: string }) {
  const [sending, setSending] = useState<{ type: string; percent: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef("");
  const router = useRouter();

  async function send(file: File | undefined) {
    if (!file) return;
    const type = target.current;
    setSending({ type, percent: 0 });
    try {
      await uploadFile(file, { purpose, documentType: type, ...(vehicleId ? { vehicleId } : {}) }, (percent) => setSending({ type, percent }));
      toast.success("Document uploaded");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    }
    setSending(null);
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.type} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {row.label} <span className="font-normal text-muted-foreground">{row.required ? "(required)" : "(if you have it)"}</span>
              </p>
              {row.current && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <StatusBadge status={row.current.status} />
                  <a href={`/api/files/${row.current.fileId}`} target="_blank" rel="noreferrer" className="underline">
                    {row.current.fileName}
                  </a>
                  {row.current.expires && <span>Valid until {row.current.expires}</span>}
                </p>
              )}
              {row.current?.notes && <p className="mt-1 text-sm text-destructive">{row.current.notes}</p>}
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={sending !== null}
              aria-label={`${row.current ? "Replace" : "Upload"} ${row.label}`}
              onClick={() => {
                target.current = row.type;
                input.current?.click();
              }}
            >
              {sending?.type === row.type ? `${sending.percent}%` : row.current ? "Replace" : "Upload"}
            </Button>
          </li>
        ))}
      </ul>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*,application/pdf"
        onChange={(e) => {
          void send(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <p className="mt-3 text-xs text-muted-foreground">PDF or photo, up to 4 MB. Only you and GOibex reviewers can open these.</p>
    </>
  );
}
