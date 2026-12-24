import type { additionalCharges, inspections } from "@/db/schema";
import { DetailGrid, Panel, StatusBadge } from "@/components/dashboard/ui";
import { CHARGE_CATEGORIES } from "@/lib/deposit";
import { formatDateTimeIst, formatPaise } from "@/lib/format";
import { ACCESSORIES } from "@/lib/inspection";

type Inspection = typeof inspections.$inferSelect;
type Charge = typeof additionalCharges.$inferSelect;

export function PrivatePhotos({ ids, label }: { ids: string[]; label: string }) {
  if (ids.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id, i) => (
        <li key={id}>
          <a href={`/api/files/${id}`} target="_blank" rel="noreferrer" className="block size-20 overflow-hidden rounded-[6px] bg-dust focus-visible:outline-2 focus-visible:outline-ring">
            {/* eslint-disable-next-line @next/next/no-img-element -- private file, must not go through the public image optimiser */}
            <img src={`/api/files/${id}`} alt={`${label} ${i + 1}`} loading="lazy" className="size-full object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** What was recorded at pickup and return. `footer` adds the customer's confirm form. */
export function InspectionPanels({ inspections: rows, footer }: { inspections: Inspection[]; footer?: (row: Inspection) => React.ReactNode }) {
  return rows.map((row) => {
    const present = ACCESSORIES.filter((a) => row.accessoriesChecklist[a.key]).map((a) => a.label);
    return (
      <Panel key={row.id} title={row.type === "handover" ? "Pickup record" : "Return record"} eyebrow={formatDateTimeIst(row.performedAt)}>
        <DetailGrid
          items={[
            { label: "Odometer", value: row.odometerReading == null ? "Not recorded" : `${row.odometerReading.toLocaleString("en-IN")} km` },
            { label: "Fuel or charge", value: row.fuelOrChargeLevelPercent == null ? "Not recorded" : `${row.fuelOrChargeLevelPercent}%` },
            { label: "Accessories", value: present.length > 0 ? present.join(", ") : "None recorded" },
            { label: "Condition notes", value: row.conditionNotes ?? "None" },
          ]}
        />
        <div className="mt-5">
          <PrivatePhotos ids={row.photoFileKeys} label={row.type === "handover" ? "Pickup photo" : "Return photo"} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          {row.customerAcknowledgedAt ? `Confirmed by the customer on ${formatDateTimeIst(row.customerAcknowledgedAt)}.` : "Not yet confirmed by the customer."}
          {row.customerComment && ` They said: “${row.customerComment}”`}
        </p>
        {footer?.(row)}
      </Panel>
    );
  });
}

const CHARGE_STATUS: Record<Charge["reviewStatus"], string> = {
  alleged: "awaiting_customer",
  confirmed: "accepted",
  disputed: "disputed",
  resolved: "decided",
};

export function ChargeList({ charges, footer }: { charges: Charge[]; footer?: (charge: Charge) => React.ReactNode }) {
  return (
    <ul className="divide-y divide-border">
      {charges.map((c) => (
        <li key={c.id} className="space-y-3 py-5 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{CHARGE_CATEGORIES[c.category].label}</p>
            <p className="font-medium tabular-nums">{formatPaise(c.amountPaise)}</p>
          </div>
          <p className="text-sm text-muted-foreground">{c.reason}</p>
          <PrivatePhotos ids={c.evidenceFileKeys} label="Evidence" />
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={CHARGE_STATUS[c.reviewStatus]} />
            {c.approvedAmountPaise != null && <span>{formatPaise(c.approvedAmountPaise)} taken from the deposit</span>}
          </div>
          {c.customerNote && <p className="text-sm">Customer: “{c.customerNote}”</p>}
          {c.resolutionNotes && <p className="text-sm">GOibex: {c.resolutionNotes}</p>}
          {footer?.(c)}
        </li>
      ))}
    </ul>
  );
}
