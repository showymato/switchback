"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, ImagePlus, RefreshCw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/upload-client";
import { cn } from "@/lib/utils";
import { reorderPhotosAction } from "@/server/actions/partner";

interface Photo {
  id: string;
  url: string;
}

interface Job {
  key: string;
  name: string;
  percent: number;
  error?: string;
  file: File;
}

/** Listing photos: add, take with the camera, reorder, choose the cover, replace and delete. */
export function PhotoManager({ vehicleId, photos, minimum, suggestions }: { vehicleId: string; photos: Photo[]; minimum: number; suggestions: string[] }) {
  const [order, setOrder] = useState<string[] | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, start] = useTransition();
  const [dragged, setDragged] = useState<string | null>(null);
  const replacing = useRef<string | null>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const byId = new Map(photos.map((p) => [p.id, p]));
  // A local order wins until the server's list has changed (a photo was added or removed).
  const current = order && order.length === photos.length && order.every((id) => byId.has(id)) ? order.map((id) => byId.get(id)!) : photos;

  async function send(files: File[], replaceId?: string) {
    const queue: Job[] = files.map((file) => ({ key: crypto.randomUUID(), name: file.name, percent: 0, file }));
    setJobs((j) => [...j.filter((x) => x.error), ...queue]);
    for (const job of queue) {
      try {
        await uploadFile(job.file, { purpose: "listing", vehicleId, ...(replaceId ? { replaceId } : {}) }, (percent) => setJobs((all) => all.map((x) => (x.key === job.key ? { ...x, percent } : x))));
        setJobs((all) => all.filter((x) => x.key !== job.key));
        router.refresh();
      } catch (err) {
        setJobs((all) => all.map((x) => (x.key === job.key ? { ...x, error: (err as Error).message } : x)));
      }
    }
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>, replaceId?: string) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length > 0) void send(files, replaceId);
  }

  function save(ids: string[]) {
    setOrder(ids);
    start(async () => {
      const result = await reorderPhotosAction(vehicleId, ids);
      if (!result.ok) toast.error(result.error);
      router.refresh();
    });
  }

  function move(id: string, to: number) {
    const ids = current.map((p) => p.id);
    const from = ids.indexOf(id);
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    save(ids);
  }

  function remove(id: string) {
    start(async () => {
      const res = await fetch(`/api/uploads?photo=${id}`, { method: "DELETE" }).catch(() => null);
      if (!res?.ok) toast.error((await res?.json().catch(() => null))?.error ?? "We couldn’t delete that photo. Please try again.");
      router.refresh();
    });
  }

  const missing = Math.max(0, minimum - photos.length);

  return (
    <div>
      <p className="text-sm text-muted-foreground" role="status">
        {photos.length} added.{" "}
        {missing > 0 ? <strong className="text-foreground">{missing} more needed before you can submit this vehicle.</strong> : "You have enough to submit. More photos help travellers choose."}
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {current.map((p, i) => (
          <li
            key={p.id}
            draggable
            onDragStart={() => setDragged(p.id)}
            onDragEnd={() => setDragged(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) move(dragged, i);
            }}
            className={cn("overflow-hidden rounded-[6px] bg-background ring-1 ring-asphalt/10", dragged === p.id && "opacity-50")}
          >
            <div className="relative aspect-[4/3] bg-dust">
              {/* eslint-disable-next-line @next/next/no-img-element -- already a small, optimised variant */}
              <img src={p.url} alt={`Photo ${i + 1}`} className="size-full object-cover" />
              {i === 0 && <span className="technical-label absolute left-2 top-2 rounded-[3px] bg-alpine px-2 py-1 text-ivory">Cover</span>}
            </div>
            <div className="flex justify-between p-1">
              <IconButton label={`Move photo ${i + 1} earlier`} disabled={busy || i === 0} onClick={() => move(p.id, i - 1)} icon={ArrowLeft} />
              <IconButton label={`Move photo ${i + 1} later`} disabled={busy || i === current.length - 1} onClick={() => move(p.id, i + 1)} icon={ArrowRight} />
              <IconButton label={`Make photo ${i + 1} the cover`} disabled={busy || i === 0} onClick={() => move(p.id, 0)} icon={Star} />
              <IconButton
                label={`Replace photo ${i + 1}`}
                disabled={busy}
                onClick={() => {
                  replacing.current = p.id;
                  replaceInput.current?.click();
                }}
                icon={RefreshCw}
              />
              <IconButton label={`Delete photo ${i + 1}`} disabled={busy} onClick={() => remove(p.id)} icon={Trash2} />
            </div>
          </li>
        ))}
      </ul>

      {jobs.length > 0 && (
        <ul className="mt-4 space-y-2" aria-live="polite">
          {jobs.map((job) => (
            <li key={job.key} className="rounded-[6px] bg-background px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate">{job.name}</span>
                {job.error ? (
                  <span className="flex shrink-0 gap-3">
                    <button type="button" className="underline" onClick={() => { setJobs((all) => all.filter((x) => x.key !== job.key)); void send([job.file]); }}>
                      Try again
                    </button>
                    <button type="button" className="underline" onClick={() => setJobs((all) => all.filter((x) => x.key !== job.key))}>
                      Dismiss
                    </button>
                  </span>
                ) : (
                  <span className="tabular-nums">{job.percent < 100 ? `${job.percent}%` : "Processing…"}</span>
                )}
              </div>
              {job.error ? <p className="mt-1 text-destructive">{job.error}</p> : <progress value={job.percent} max={100} aria-label={`Uploading ${job.name}`} className="mt-2 h-1 w-full accent-alpine" />}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={() => addInput.current?.click()}>
          <ImagePlus aria-hidden /> Add photos
        </Button>
        <Button type="button" variant="outline" onClick={() => cameraInput.current?.click()} className="sm:hidden">
          <Camera aria-hidden /> Take a photo
        </Button>
      </div>
      <input ref={addInput} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e)} />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e)} />
      <input ref={replaceInput} type="file" accept="image/*" hidden onChange={(e) => pick(e, replacing.current ?? undefined)} />

      <div className="mt-6 border-t border-border pt-4">
        <p className="text-sm font-medium">Photos that work well</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {suggestions.join(", ")}. Use daylight, and only photos of this exact vehicle.
        </p>
      </div>
    </div>
  );
}

function IconButton({ label, icon: Icon, ...rest }: { label: string; icon: typeof Star } & React.ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-[4px] text-foreground/70 hover:bg-dust hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-30" {...rest}>
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
