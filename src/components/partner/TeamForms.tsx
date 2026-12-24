"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { StaffRole } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { selectClass } from "@/components/forms/ActionForm";
import { inviteStaffAction, updateStaffAction } from "@/server/actions/partner";

type Roles = { value: StaffRole; label: string; can: string }[];

export function InviteForm({ roles }: { roles: Roles }) {
  const [state, action, pending] = useActionState(inviteStaffAction, null);
  const [role, setRole] = useState<StaffRole>("counter");
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Their email</span>
          <Input name="email" type="email" autoComplete="off" required />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Role</span>
          <select name="role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">Can use: {roles.find((r) => r.value === role)?.can}.</p>
      {state && !state.ok && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create invite link"}</Button>
      {state?.ok && (
        <div className="rounded-[8px] border border-border p-4 text-sm" role="status">
          <p>Send this link to them yourself. It works once, for 7 days.</p>
          <p className="mt-2 break-all font-mono text-xs">{state.data.link}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => navigator.clipboard.writeText(state.data.link).then(() => toast.success("Link copied"), () => toast.error("Copy the link by hand"))}>
            Copy link
          </Button>
        </div>
      )}
    </form>
  );
}

export function RoleSelect({ memberId, name, role, roles }: { memberId: string; name: string; role: StaffRole; roles: Roles }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      aria-label={`Role of ${name}`}
      className={`${selectClass} w-32`}
      value={role}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value as StaffRole;
        start(async () => {
          const result = await updateStaffAction(memberId, next);
          if (result.ok) toast.success("Role changed");
          else toast.error(result.error);
          router.refresh();
        });
      }}
    >
      {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
    </select>
  );
}
