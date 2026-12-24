import { requireRole } from "@/lib/auth";
import { listReviewsForAdmin } from "@/server/queries/admin";
import { moderateReviewAction } from "@/server/actions/admin";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/dashboard/ui";
import { formatDateTimeIst } from "@/lib/format";

export default async function AdminReviewsPage() {
  await requireRole("admin", "super_admin");
  const rows = await listReviewsForAdmin();
  return (
    <div>
      <PageHeader title="Reviews" description="Hide a review only for private details, abuse or being off topic. A low rating isn’t a reason." />
      {rows.length === 0 ? (
        <EmptyState title="No reviews yet" />
      ) : (
        <div className="space-y-1">
          {rows.map(({ review, make, model, partnerName, customerName }) => (
            <Panel key={review.id} title={`${review.rating} of 5: ${make} ${model}`} action={review.reportedAt ? <StatusBadge status="needs_review" /> : !review.isPublished ? <StatusBadge status="hidden" /> : undefined}>
              <p className="text-sm">{review.comment || "No comment."}</p>
              {review.partnerResponse && <p className="mt-3 text-sm text-muted-foreground">{partnerName} replied: {review.partnerResponse}</p>}
              <p className="mt-3 text-xs text-muted-foreground">{customerName}, {formatDateTimeIst(review.createdAt)}</p>
              {review.reportReason && <p className="mt-3 text-sm text-destructive">Reported: {review.reportReason}</p>}
              {review.moderationNote && <p className="mt-3 text-sm text-muted-foreground">Last decision: {review.moderationNote}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {review.isPublished && <ReasonButton action={moderateReviewAction} fields={{ reviewId: review.id, decision: "hide" }} label="Hide" reasonLabel="Which rule does it break?" success="Review hidden" />}
                {(review.reportedAt || !review.isPublished) && <ReasonButton action={moderateReviewAction} fields={{ reviewId: review.id, decision: "keep" }} label={review.isPublished ? "Keep it" : "Publish again"} reasonLabel="Why should it stay?" success="Review published" />}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
