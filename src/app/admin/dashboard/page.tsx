import { requireRole } from "@/lib/auth";
import { getFunnel } from "@/server/services/analytics";
import { getAdminDashboardMetrics } from "@/server/queries/admin";
import { formatPaise } from "@/lib/format";
import { PageHeader, Panel, PanelLink, Row, RowList, StatCard, StatGrid } from "@/components/dashboard/ui";

export default async function AdminDashboardPage() {
  await requireRole("admin", "super_admin");
  const m = await getAdminDashboardMetrics();

  const mix = [
    { label: "Active / confirmed", value: Number(m.bookings.confirmed), color: "bg-navy" },
    { label: "Completed", value: Number(m.bookings.completed), color: "bg-success" },
    { label: "Cancelled / expired", value: Number(m.bookings.cancelled), color: "bg-steel" },
    { label: "Disputed", value: Number(m.bookings.disputed), color: "bg-orange" },
  ];
  const funnel = await getFunnel();
  const waiting = [
    { label: "Payments that need checking", count: m.queues.payments, href: "/admin/payments" },
    { label: "Refunds that failed", count: m.queues.failedRefunds, href: "/admin/refunds" },
    { label: "Open disputes", count: m.queues.disputes, href: "/admin/disputes" },
    { label: "Disputed deposit deductions", count: m.queues.deductions, href: "/admin/deposits" },
    { label: "Support requests to answer", count: m.queues.support, href: "/admin/support" },
    { label: "Partner applications", count: Number(m.partners.pending), href: "/admin/partners" },
    { label: "Vehicles to review", count: Number(m.vehicles.pending), href: "/admin/vehicles" },
    { label: "Reported reviews", count: m.queues.reports, href: "/admin/reviews" },
    { label: "Account deletion requests", count: m.queues.deletions, href: "/admin/users?deletion=1" },
    { label: "Town and vehicle requests", count: m.queues.requests, href: "/admin/requests" },
  ].filter((w) => w.count > 0);
  const mixTotal = mix.reduce((sum, s) => sum + s.value, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Operations dashboard"
        description="What needs a decision today, and how the marketplace is doing."
      />

      {waiting.length > 0 ? (
        <RowList className="mb-6">
          {waiting.map((w) => (
            <Row key={w.href} href={w.href} title={w.label} aside={<span className="font-heading text-lg tabular-nums">{w.count}</span>} />
          ))}
        </RowList>
      ) : (
        <p className="mb-6 text-sm text-muted-foreground">Nothing is waiting for you.</p>
      )}

      <div className="technical-label mb-2 text-muted-foreground">Last 30 days</div>
      <StatGrid className="mb-6">
        {funnel.map((step, i) => <StatCard key={step.name} index={i + 1} label={step.label} value={step.count} />)}
      </StatGrid>

      <div className="technical-label mb-2 text-muted-foreground">Money</div>
      <StatGrid className="mb-6">
        <StatCard index={1} label="Rental value, paid bookings" value={formatPaise(m.gmvPaise)} tone="navy" />
        <StatCard index={2} label="Commission" value={formatPaise(m.commissionPaise)} tone="orange" delay={0.04} />
        <StatCard
          index={3}
          label="Pending refunds"
          value={m.pendingRefunds.count}
          hint={formatPaise(m.pendingRefunds.totalPaise)}
          href="/admin/refunds"
          delay={0.08}
        />
        <StatCard index={4} label="Payment failures" value={m.paymentFailures} delay={0.12} />
      </StatGrid>

      <div className="grid gap-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Booking mix" eyebrow={`${m.bookings.total} bookings total`} action={<PanelLink href="/admin/bookings">View all</PanelLink>}>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-dust">
            {mixTotal > 0 &&
              mix.map((s) => (
                <div key={s.label} className={`${s.color} h-full`} style={{ width: `${(s.value / mixTotal) * 100}%` }} title={`${s.label}: ${s.value}`} />
              ))}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5">
            {mix.map((s) => (
              <div key={s.label}>
                <dt className="technical-label flex items-center gap-2 text-muted-foreground">
                  <span className={`size-2 rounded-full ${s.color}`} />
                  {s.label}
                </dt>
                <dd className="font-heading mt-1.5 text-2xl tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <div className="grid gap-1">
          <StatCard
            label="Partners"
            value={`${m.partners.approved} approved`}
            hint={`${m.partners.pending} waiting for review`}
            href="/admin/partners"
            delay={0.06}
          />
          <StatCard
            label="Vehicles"
            value={`${m.vehicles.published} live`}
            hint={`${m.vehicles.pending} waiting for review`}
            href="/admin/vehicles"
            delay={0.1}
          />
        </div>
      </div>
    </div>
  );
}
