import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { STAGE_LABEL } from "@/lib/crm";
import { PageHeader, Card, StatCard, Badge } from "@/components/ui";
import { Funnel, BarList, Donut } from "@/components/charts";

const FUNNEL = [
  "new_inquiry",
  "qualified",
  "itinerary_shared",
  "quotation_sent",
  "negotiation",
  "booking_confirmed",
  "trip_completed",
];

export default async function ReportsPage() {
  await requirePermission("reports.sales_pipeline");
  const showRevenue = await can("reports.revenue");
  const showOps = await can("reports.operations");

  const [byStage, bySource, byOwner, users, leadTotal] = await Promise.all([
    prisma.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["source"], _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["ownerId"], _count: { _all: true } }),
    prisma.user.findMany({ select: { id: true, name: true } }),
    prisma.lead.count(),
  ]);

  const stageMap = Object.fromEntries(
    byStage.map((s) => [s.stage, s._count._all]),
  );
  const won =
    (stageMap["booking_confirmed"] ?? 0) + (stageMap["trip_completed"] ?? 0);
  const conversion = leadTotal > 0 ? Math.round((won / leadTotal) * 100) : 0;
  const userName = (id: string | null) =>
    users.find((u) => u.id === id)?.name ?? "Unassigned";

  return (
    <div className="animate-in">
      <PageHeader
        eyebrow="Insights"
        title="Reports & Analytics"
        subtitle="Pipeline, revenue, and operations intelligence"
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Leads" value={leadTotal} accent="default" />
        <StatCard label="Won" value={won} accent="green" />
        <StatCard
          label="Conversion"
          value={`${conversion}%`}
          accent="brand"
        />
        <StatCard
          label="Lost / Cold"
          value={(stageMap["lost"] ?? 0) + (stageMap["cold"] ?? 0)}
          accent="gold"
        />
      </div>

      <h2 className="mb-3 mt-8 font-display text-xl font-semibold text-foreground">
        Sales Pipeline
      </h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 text-sm font-semibold text-muted">
            Lead Funnel
          </div>
          <Funnel
            steps={FUNNEL.map((s) => ({
              label: STAGE_LABEL[s],
              value: stageMap[s] ?? 0,
            }))}
          />
        </Card>
        <Card>
          <div className="mb-4 text-sm font-semibold text-muted">
            Source Attribution
          </div>
          <BarList
            items={bySource
              .map((s) => ({ label: s.source, value: s._count._all }))
              .sort((a, b) => b.value - a.value)}
          />
        </Card>
      </div>

      <div className="mt-4">
        <Card>
          <div className="mb-4 text-sm font-semibold text-muted">
            Executive Performance — Leads Handled
          </div>
          <BarList
            items={byOwner
              .map((o) => ({
                label: userName(o.ownerId),
                value: o._count._all,
              }))
              .sort((a, b) => b.value - a.value)}
          />
        </Card>
      </div>

      {showRevenue && <RevenueSection />}
      {showOps && <OpsSection />}
    </div>
  );
}

async function RevenueSection() {
  const [quotes, payments, invoices, leads, supplierAgg] = await Promise.all([
    prisma.quotation.findMany({
      where: { status: { in: ["accepted", "approved"] } },
      include: { lead: { select: { destinationInterest: true } } },
    }),
    prisma.payment.aggregate({ _sum: { amount: true } }),
    prisma.invoice.findMany({ select: { taxBreakdown: true } }),
    prisma.lead.findMany({
      where: {
        activities: {
          some: { type: { not: "stage_change" } },
        },
      },
      include: {
        activities: {
          where: { type: { not: "stage_change" } },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    }),
    prisma.supplierBooking.aggregate({
      _sum: { sellPrice: true, costPrice: true },
      where: { status: "confirmed" },
    }),
  ]);

  const booked = quotes.reduce((s, q) => s + q.total, 0);
  const collected = payments._sum.amount ?? 0;
  const avgDealSize = quotes.length ? booked / quotes.length : 0;

  // First non-system activity timestamp vs lead.createdAt → avg response.
  const responseTimes = leads
    .map((l) => {
      const first = l.activities[0];
      if (!first) return null;
      return (first.createdAt.getTime() - l.createdAt.getTime()) / 3600000;
    })
    .filter((x): x is number => x !== null && x >= 0);
  const avgResponseHrs = responseTimes.length
    ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
    : 0;

  const realisedSell = supplierAgg._sum.sellPrice ?? 0;
  const realisedCost = supplierAgg._sum.costPrice ?? 0;
  const realisedMargin = realisedSell - realisedCost;
  const realisedMarginPct =
    realisedSell > 0 ? Math.round((realisedMargin / realisedSell) * 100) : 0;

  const byDest: Record<string, number> = {};
  for (const q of quotes) {
    const d = q.lead.destinationInterest || "Unspecified";
    byDest[d] = (byDest[d] ?? 0) + q.total;
  }
  let gst = 0;
  for (const iv of invoices) {
    try {
      const bd = iv.taxBreakdown ? JSON.parse(iv.taxBreakdown) : {};
      gst += (bd.cgst ?? 0) + (bd.sgst ?? 0) + (bd.igst ?? 0);
    } catch {}
  }

  return (
    <>
      <h2 className="mb-3 mt-8 font-display text-xl font-semibold text-foreground">
        Revenue &amp; Finance
      </h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-4 text-sm font-semibold text-muted">
            Booked vs Collected
          </div>
          <Donut
            size={140}
            segments={[
              { label: "Collected", value: collected, color: "#3f7d6e" },
              {
                label: "Outstanding",
                value: Math.max(0, booked - collected),
                color: "#c8102e",
              },
            ]}
            centerLabel={inr(booked)}
            centerSub="booked"
          />
        </Card>
        <Card className="lg:col-span-2">
          <div className="mb-4 text-sm font-semibold text-muted">
            Revenue by Destination
          </div>
          <BarList
            items={Object.entries(byDest)
              .map(([label, value]) => ({ label, value }))
              .sort((a, b) => b.value - a.value)}
            valueFormat={(n) => inr(n)}
          />
        </Card>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Revenue Booked" value={inr(booked)} accent="gold" />
        <StatCard
          label="Collected"
          value={inr(collected)}
          accent="green"
        />
        <StatCard label="GST Liability" value={inr(gst)} accent="brand" />
        <StatCard
          label="Avg Deal Size"
          value={inr(avgDealSize)}
          accent="gold"
        />
        <StatCard
          label="Avg Response Time"
          value={
            avgResponseHrs >= 24
              ? `${(avgResponseHrs / 24).toFixed(1)}d`
              : `${avgResponseHrs.toFixed(1)}h`
          }
          accent="default"
        />
        <StatCard
          label="Quotations"
          value={quotes.length}
          accent="default"
        />
        <StatCard
          label="Realised Margin"
          value={inr(realisedMargin)}
          hint={`${realisedMarginPct}% across ${
            realisedSell > 0 ? "confirmed" : "no"
          } supplier bookings`}
          accent={realisedMargin >= 0 ? "green" : "brand"}
        />
        <StatCard
          label="Supplier Cost"
          value={inr(realisedCost)}
          hint="actual buy price across confirmed suppliers"
          accent="default"
        />
        <StatCard
          label="Supplier Sell"
          value={inr(realisedSell)}
          hint="sell price across confirmed suppliers"
          accent="default"
        />
      </div>
    </>
  );
}

async function OpsSection() {
  const [bookings, tasks, npsBookings, vendorTasks] = await Promise.all([
    prisma.booking.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.task.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.booking.findMany({
      where: { npsRating: { not: null } },
      select: { npsRating: true, npsComment: true, lead: { select: { contactName: true } } },
    }),
    prisma.task.findMany({
      where: { title: { startsWith: "Vendor:" } },
      select: { title: true, status: true },
    }),
  ]);
  const taskMap = Object.fromEntries(
    tasks.map((t) => [t.status, t._count._all]),
  );
  const totalTasks = tasks.reduce((s, t) => s + t._count._all, 0);
  const done = taskMap["done"] ?? 0;
  const completion =
    totalTasks > 0 ? Math.round((done / totalTasks) * 100) : 0;

  const npsAvg =
    npsBookings.length > 0
      ? npsBookings.reduce((s, b) => s + (b.npsRating ?? 0), 0) /
        npsBookings.length
      : null;
  const promoters = npsBookings.filter((b) => (b.npsRating ?? 0) >= 9).length;
  const detractors = npsBookings.filter((b) => (b.npsRating ?? 0) <= 6).length;
  const nps =
    npsBookings.length > 0
      ? Math.round(
          ((promoters - detractors) / npsBookings.length) * 100,
        )
      : null;

  // Vendor performance: parse vendor name from task title, count confirmed (done) vs total.
  const vendorStats: Record<string, { total: number; confirmed: number }> = {};
  for (const t of vendorTasks) {
    const m = t.title.match(/Vendor:\s*([^—\-]+?)\s*[—\-]/);
    const name = m?.[1]?.trim();
    if (!name) continue;
    vendorStats[name] ??= { total: 0, confirmed: 0 };
    vendorStats[name].total++;
    if (t.status === "done") vendorStats[name].confirmed++;
  }

  return (
    <>
      <h2 className="mb-3 mt-8 font-display text-xl font-semibold text-foreground">
        Operations
      </h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <StatCard
          label="Task Completion"
          value={`${completion}%`}
          hint={`${done} of ${totalTasks} done`}
          accent="green"
        />
        <StatCard
          label="Avg NPS"
          value={
            npsAvg !== null ? `${npsAvg.toFixed(1)}/10` : "—"
          }
          hint={`${npsBookings.length} response${
            npsBookings.length === 1 ? "" : "s"
          }`}
          accent="gold"
        />
        <StatCard
          label="NPS Score"
          value={nps !== null ? `${nps > 0 ? "+" : ""}${nps}` : "—"}
          hint={`${promoters} promoters · ${detractors} detractors`}
          accent="brand"
        />
        <StatCard
          label="Vendors Tracked"
          value={Object.keys(vendorStats).length}
          accent="default"
        />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 text-sm font-semibold text-muted">
            Bookings by Status
          </div>
          <div className="flex flex-wrap gap-2">
            {bookings.map((b) => (
              <Badge key={b.status} color="blue">
                {b.status.replace(/_/g, " ")}: {b._count._all}
              </Badge>
            ))}
            {bookings.length === 0 && (
              <span className="text-sm text-muted">No bookings yet.</span>
            )}
          </div>
        </Card>
        <Card>
          <div className="mb-3 text-sm font-semibold text-muted">
            Vendor Confirmation Rate
          </div>
          {Object.keys(vendorStats).length === 0 ? (
            <p className="text-sm text-muted">No vendor coordination logged.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {Object.entries(vendorStats)
                .sort((a, b) => b[1].total - a[1].total)
                .map(([name, s]) => {
                  const pct = Math.round((s.confirmed / s.total) * 100);
                  return (
                    <li key={name}>
                      <div className="mb-1 flex justify-between">
                        <span>{name}</span>
                        <span className="text-muted">
                          {s.confirmed}/{s.total} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-line">
                        <div
                          className="h-1.5 rounded-full bg-brand"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
