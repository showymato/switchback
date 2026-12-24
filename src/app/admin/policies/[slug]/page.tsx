import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { POLICY_BY_SLUG } from "@/content/legal";
import { approvePolicyAction } from "@/server/actions/admin";
import { getLatestApproved, getPolicyHistory, missingTokens } from "@/server/services/legal";
import { getBusiness } from "@/server/services/settings";
import { ActionForm, CheckField, Field, TextField } from "@/components/forms/ActionForm";
import { PageHeader, Panel, PanelLink, Row } from "@/components/dashboard/ui";
import { formatDateTimeIst } from "@/lib/format";

export default async function AdminPolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const admin = await requireRole("admin", "super_admin");
  const { slug } = await params;
  const draft = Object.hasOwn(POLICY_BY_SLUG, slug) ? POLICY_BY_SLUG[slug] : null;
  if (!draft) notFound();
  const [approved, history, business] = await Promise.all([getLatestApproved(), getPolicyHistory(slug), getBusiness()]);
  const current = approved.get(slug);
  const text = current?.body ?? draft.body.trim();
  const missing = missingTokens(text, business);

  return (
    <div>
      <PageHeader title={draft.title} status={current ? "approved" : "draft"} description={draft.summary} actions={<PanelLink href={`/${slug}`}>View the page</PanelLink>} />
      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title={current ? "Publish a new version" : "Approve the first version"}>
          {admin.role !== "super_admin" ? (
            <p className="text-sm text-muted-foreground">Only a super admin can approve policies.</p>
          ) : (
            <ActionForm key={current?.version ?? 0} action={approvePolicyAction} submit="Approve and publish" success="Policy published">
              {missing.length > 0 && <p className="text-sm text-destructive">Add these in Settings first: {missing.join(", ")}</p>}
              <input type="hidden" name="slug" value={slug} />
              <TextField name="body" label="Policy text" hint="Use ## for headings, - for lists and [text](/page) for links." defaultValue={text} rows={28} className="[&_textarea]:font-mono [&_textarea]:text-[13px]" required />
              <Field name="reviewedBy" label="Lawyer or firm who reviewed this text" required />
              <Field name="changeNote" label="What changed, shown publicly" required />
              <CheckField name="confirm">They reviewed exactly this text.</CheckField>
            </ActionForm>
          )}
        </Panel>
        <Panel title="Versions" bodyClassName="p-0">
          {history.length === 0 && <p className="p-5 text-sm text-muted-foreground">None approved yet.</p>}
          {history.map((v) => <Row key={v.id} title={`Version ${v.version}`} meta={`${formatDateTimeIst(v.createdAt)}. ${v.reviewedBy}. ${v.changeNote ?? ""}`} />)}
        </Panel>
      </div>
    </div>
  );
}
