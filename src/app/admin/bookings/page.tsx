import { requireRole } from "@/lib/auth";
import { bookings as bookingsTable, type BookingStatus } from "@/db/schema";
import { listBookingsForAdmin } from "@/server/queries/admin";
import { SearchBar } from "@/components/admin/SearchBar";
import { EmptyState, PageHeader, Row, RowList, StatusBadge } from "@/components/dashboard/ui";
import { selectClass } from "@/components/forms/select-class";
import { formatDateTimeIst, titleCase } from "@/lib/format";

const STATUSES = bookingsTable.status.enumValues;

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin", "super_admin");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const status = STATUSES.find((s) => s === sp.status) as BookingStatus | undefined;
  const bookings = await listBookingsForAdmin({ status, q });

  return (
    <div>
      <PageHeader title="Bookings" description="The latest 100 that match." />
      <SearchBar label="Reference, traveller, email or partner" defaultValue={q}>
        <label className="text-sm">
          <span className="mb-1.5 block">Status</span>
          <select name="status" defaultValue={status ?? ""} className={selectClass}>
            <option value="">Any</option>
            {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
        </label>
      </SearchBar>
      {bookings.length === 0 ? (
        <EmptyState title="No bookings found" />
      ) : (
        <RowList>
          {bookings.map(({ booking, vehicle, customer, partner }) => (
            <Row
              key={booking.id}
              href={`/admin/bookings/${booking.id}`}
              title={`${booking.reference}: ${vehicle.make} ${vehicle.model}`}
              meta={`${customer.fullName}, ${partner.businessName}, ${formatDateTimeIst(booking.startsAt)}`}
              aside={<StatusBadge status={booking.status} />}
            />
          ))}
        </RowList>
      )}
    </div>
  );
}
