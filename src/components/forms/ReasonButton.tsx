"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionForm, TextField } from "@/components/forms/ActionForm";
import type { ActionResult } from "@/server/actions/auth";

/** Opens a small form that needs a written reason before something consequential happens. */
export function ReasonButton({
  action,
  fields = {},
  name = "reason",
  label,
  reasonLabel,
  note,
  submit,
  success,
  variant = "outline",
}: {
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  fields?: Record<string, string>;
  name?: string;
  label: string;
  reasonLabel: string;
  note?: string;
  submit?: string;
  success?: string;
  variant?: "outline" | "destructive";
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant={variant} size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <div className="w-full rounded-[8px] border border-border p-4">
      {note && <p className="mb-3 text-sm text-muted-foreground">{note}</p>}
      <ActionForm action={action} submit={submit ?? label} success={success} variant={variant === "destructive" ? "destructive" : "default"} size="sm" onDone={() => setOpen(false)}>
        {Object.entries(fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <TextField name={name} label={reasonLabel} required autoFocus />
      </ActionForm>
      <button type="button" onClick={() => setOpen(false)} className="mt-3 text-sm text-muted-foreground underline">
        Never mind
      </button>
    </div>
  );
}
