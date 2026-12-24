"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Result = { ok: true; data?: unknown } | { ok: false; error: string };

/** A button that runs one server action. With `confirm`, it asks first in an accessible dialog. */
export function ActionButton({
  action,
  children,
  confirm,
  success,
  variant = "outline",
  size = "sm",
}: {
  action: () => Promise<Result | void>;
  children: React.ReactNode;
  confirm?: { title: string; body: string; label: string };
  success?: string;
  variant?: "default" | "accent" | "outline" | "destructive" | "ghost";
  size?: "default" | "sm";
}) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const run = () =>
    start(async () => {
      const result = await action();
      setAsking(false);
      if (result && !result.ok) toast.error(result.error);
      else {
        if (success) toast.success(success);
        router.refresh();
      }
    });

  return (
    <>
      <Button type="button" variant={variant} size={size} disabled={pending} onClick={() => (confirm ? setAsking(true) : run())}>
        {pending ? "Working…" : children}
      </Button>
      {confirm && (
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirm.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Go back</AlertDialogCancel>
              <Button variant={variant === "destructive" ? "destructive" : "default"} onClick={run} disabled={pending}>
                {pending ? "Working…" : confirm.label}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
