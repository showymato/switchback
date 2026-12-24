import { requireRole } from "@/lib/auth";
import { listUsersForAdmin } from "@/server/queries/admin";
import { anonymiseUserAction, setUserActiveAction } from "@/server/actions/admin";
import { SearchBar } from "@/components/admin/SearchBar";
import { ActionForm, Field } from "@/components/forms/ActionForm";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/dashboard/ui";
import { formatDateIst, titleCase } from "@/lib/format";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireRole("admin", "super_admin");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const deletion = sp.deletion === "1";
  const rows = await listUsersForAdmin({ q, deletion });
  return (
    <div>
      <PageHeader title={deletion ? "Deletion requests" : "Users"} description="The newest 50 that match." />
      <SearchBar label="Name, email or phone" defaultValue={q}>{deletion && <input type="hidden" name="deletion" value="1" />}</SearchBar>
      {rows.length === 0 ? (
        <EmptyState title="Nobody found" />
      ) : (
        <div className="space-y-1">
          {rows.map((u) => (
            <Panel key={u.id} title={u.fullName} action={<StatusBadge status={u.isActive ? "active_account" : "blocked"} />}>
              <p className="text-sm text-muted-foreground">
                {[titleCase(u.role), u.email, u.phone, `joined ${formatDateIst(u.createdAt)}`].filter(Boolean).join(", ")}
              </p>
              {u.deletionRequestedAt && u.isActive && (
                <div className="mt-4">
                  <p className="text-sm">Asked for deletion on {formatDateIst(u.deletionRequestedAt)}.</p>
                  {admin.role === "super_admin" && (
                    <ActionForm action={anonymiseUserAction} submit="Delete personal details" variant="destructive" size="sm" success="Personal details removed" className="mt-3 max-w-sm">
                      <input type="hidden" name="userId" value={u.id} />
                      <Field name="confirm" label="Type DELETE to confirm" hint="Removes their details for good. Booking and payment amounts are kept." autoComplete="off" required />
                    </ActionForm>
                  )}
                </div>
              )}
              {u.id !== admin.id && u.role !== "super_admin" && (
                <div className="mt-4">
                  <ReasonButton action={setUserActiveAction} fields={{ userId: u.id, active: String(!u.isActive) }} label={u.isActive ? "Block" : "Unblock"} reasonLabel="Reason, kept in the audit log" note={u.isActive ? "Signs them out and stops them signing in." : undefined} success={u.isActive ? "Account blocked" : "Account unblocked"} />
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
