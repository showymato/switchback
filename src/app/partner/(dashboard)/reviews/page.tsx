import { requirePartnerPage } from "@/server/partnerAccess";
import { listPartnerReviews } from "@/server/queries/partners";
import { formatDateIst } from "@/lib/format";
import { REVIEW_ASPECTS } from "@/lib/reviews";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { EmptyState, PageHeader, Panel } from "@/components/dashboard/ui";
import { respondToReviewAction } from "@/server/actions/partner";

export default async function PartnerReviewsPage() {
  const { partner } = await requirePartnerPage("bookings");
  const rows = await listPartnerReviews(partner.id);
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={`${rows.length} published`} title="Reviews" description="Only customers who finished a rental can review. You can reply once to each review." />
      {rows.length === 0 && <EmptyState title="No reviews yet" body="They appear here after a customer’s first completed rental." />}
      <div className="space-y-1">
        {rows.map(({ review, make, model, customerName }) => (
          <Panel key={review.id} title={`${review.rating} out of 5`} eyebrow={`${make} ${model}, ${formatDateIst(review.createdAt)}`}>
            <p className="text-sm">{review.comment ?? "No written comment."}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {customerName.split(" ")[0]}. {REVIEW_ASPECTS.filter((a) => review.aspects[a.key]).map((a) => `${a.label} ${review.aspects[a.key]}/5`).join(", ")}
            </p>
            {review.partnerResponse && <p className="mt-4 border-l-2 border-border pl-4 text-sm">Your reply: {review.partnerResponse}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!review.partnerResponse && <ReasonButton action={respondToReviewAction} fields={{ reviewId: review.id, intent: "respond" }} name="text" label="Reply" reasonLabel="Your public reply" success="Reply published" />}
              {review.reportedAt ? (
                <span className="text-sm text-muted-foreground">You reported this. We’re checking it.</span>
              ) : (
                <ReasonButton action={respondToReviewAction} fields={{ reviewId: review.id, intent: "report" }} name="text" label="Report" reasonLabel="Which rule does it break?" note="We remove reviews that break the community guidelines, not reviews that are only negative." success="Reported" />
              )}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
