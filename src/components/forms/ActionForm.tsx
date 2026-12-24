"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { selectClass } from "./select-class";

export { selectClass };
import type { ActionResult } from "@/server/actions/auth";

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

const FieldErrors = createContext<{ errors: Record<string, string>; pending: boolean }>({ errors: {}, pending: false });

/**
 * One form for the whole app: keeps what was typed when something is wrong (React clears a form
 * after its action by default), moves focus to the first problem and announces the result.
 */
export function ActionForm({
  action,
  children,
  submit,
  pendingLabel = "Saving…",
  success,
  className,
  variant = "default",
  size = "default",
  reset = false,
  disabled = false,
  onDone,
}: {
  action: FormAction;
  children?: React.ReactNode;
  submit: string;
  pendingLabel?: string;
  success?: string;
  className?: string;
  variant?: "default" | "accent" | "outline" | "destructive";
  size?: "default" | "sm";
  reset?: boolean;
  disabled?: boolean;
  onDone?: () => void;
}) {
  // The message is shown here, not in an effect: a successful action often removes this form
  // from the page (a handover becomes a return), and its effects would never run.
  const [state, dispatch, pending] = useActionState(async (prev: ActionResult | null, data: FormData) => {
    const result = await action(prev, data);
    if (result.ok && success) toast.success(success);
    return result;
  }, null);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef(onDone);
  const router = useRouter();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (reset) form.current?.reset();
      router.refresh();
      done.current?.();
    } else form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state, reset, router]);

  return (
    <form
      ref={form}
      action={dispatch}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(data));
      }}
      className={cn("space-y-4", className)}
    >
      <FieldErrors value={{ errors, pending }}>{children}</FieldErrors>
      {state && !state.ok && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" variant={variant} size={size} disabled={pending || disabled}>
        {pending ? pendingLabel : submit}
      </Button>
    </form>
  );
}

function useField(name: string) {
  const id = `${useId()}-${name}`;
  const error = useContext(FieldErrors).errors[name];
  return { id, error, describe: { "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-hint` } };
}

function Frame({ id, label, error, hint, className, children }: { id: string; label: string; error?: string; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p id={`${id}-hint`} className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground", !error && !hint && "sr-only")}>
        {error ?? hint}
      </p>
    </div>
  );
}

type Shared = { name: string; label: string; hint?: React.ReactNode; className?: string };

export function Field({ name, label, hint, className, ...input }: Shared & Omit<React.ComponentProps<typeof Input>, "name" | "className">) {
  const { id, error, describe } = useField(name);
  return (
    <Frame {...{ id, label, error, hint, className }}>
      {/* A scroll over a focused number field would silently change a price. */}
      <Input id={id} name={name} {...describe} onWheel={input.type === "number" ? (e) => e.currentTarget.blur() : undefined} {...input} />
    </Frame>
  );
}

export function TextField({ name, label, hint, className, ...input }: Shared & Omit<React.ComponentProps<typeof Textarea>, "name" | "className">) {
  const { id, error, describe } = useField(name);
  return (
    <Frame {...{ id, label, error, hint, className }}>
      <Textarea id={id} name={name} rows={3} {...describe} {...input} />
    </Frame>
  );
}

export function SelectField({
  name,
  label,
  hint,
  className,
  options,
  empty,
  ...select
}: Shared & { options: { value: string; label: string }[]; empty?: string } & Omit<React.ComponentProps<"select">, "name" | "className">) {
  const { id, error, describe } = useField(name);
  return (
    <Frame {...{ id, label, error, hint, className }}>
      <select id={id} name={name} className={selectClass} {...describe} {...select}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}

export function CheckField({ name, children, className, ...input }: { name: string; children: React.ReactNode; className?: string } & Omit<React.ComponentProps<"input">, "name" | "className">) {
  const { id, error, describe } = useField(name);
  return (
    <div className={className}>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-relaxed text-foreground">
        <input id={id} type="checkbox" name={name} {...describe} className="mt-0.5 size-5 shrink-0 accent-alpine" {...input} />
        <span>{children}</span>
      </label>
      <p id={`${id}-hint`} className="text-xs text-destructive">
        {error}
      </p>
    </div>
  );
}

/** Lets nested controls (uploads, dialogs) know the form is being sent. */
export function useFormPending() {
  return useContext(FieldErrors).pending;
}
