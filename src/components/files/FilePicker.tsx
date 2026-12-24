"use client";

import { useId, useRef, useState } from "react";
import { FileText, ImagePlus, X } from "lucide-react";
import { uploadFile } from "@/lib/upload-client";
import { cn } from "@/lib/utils";

export interface UploadedFile {
  id: string;
  url: string;
  isImage: boolean;
}

/** Uploads private files as soon as they are chosen, and sends their ids with the form. */
export function FilePicker({
  name,
  label,
  fields,
  max = 10,
  allowPdf = false,
  camera = false,
  onChange,
}: {
  name: string;
  label: string;
  fields: Record<string, string>;
  max?: number;
  allowPdf?: boolean;
  camera?: boolean;
  onChange?: (files: UploadedFile[]) => void;
}) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  async function add(list: FileList | null) {
    setError(null);
    let current = files;
    for (const file of Array.from(list ?? []).slice(0, max - files.length)) {
      setProgress(0);
      try {
        const uploaded = await uploadFile(file, fields, setProgress);
        current = [...current, { ...uploaded, isImage: !file.name.toLowerCase().endsWith(".pdf") }];
        setFiles(current);
        onChange?.(current);
      } catch (err) {
        setError(`${file.name}: ${(err as Error).message}`);
      }
    }
    setProgress(null);
    if (input.current) input.current.value = "";
  }

  function remove(fileId: string) {
    const next = files.filter((f) => f.id !== fileId);
    setFiles(next);
    onChange?.(next);
  }

  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-medium text-foreground">
        {label}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {files.map((f, i) => (
          <li key={f.id} className="relative size-20 overflow-hidden rounded-[6px] bg-dust">
            <input type="hidden" name={name} value={f.id} />
            {f.isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- private file, must not go through the public image optimiser
              <img src={f.url} alt={`Upload ${i + 1}`} className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center">
                <FileText aria-hidden className="size-6" />
              </span>
            )}
            <button type="button" onClick={() => remove(f.id)} aria-label={`Remove upload ${i + 1}`} className="absolute right-0 top-0 flex size-8 items-center justify-center rounded-bl-[6px] bg-asphalt/80 text-ivory">
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
        {files.length < max && (
          <li>
            <label htmlFor={id} className={cn("flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-[6px] border border-dashed border-foreground/30 text-xs text-muted-foreground hover:border-foreground/60 has-focus-visible:outline-2 has-focus-visible:outline-ring", progress !== null && "pointer-events-none")}>
              {progress === null ? <ImagePlus aria-hidden className="size-5" /> : <span className="tabular-nums">{progress}%</span>}
              {progress === null ? "Add" : "Sending"}
              <input
                ref={input}
                id={id}
                type="file"
                multiple
                aria-labelledby={`${id}-label`}
                accept={allowPdf ? "image/*,application/pdf" : "image/*"}
                capture={camera ? "environment" : undefined}
                disabled={progress !== null}
                onChange={(e) => add(e.target.files)}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      <p role="status" className="mt-1 text-xs text-destructive">
        {error}
      </p>
    </div>
  );
}
