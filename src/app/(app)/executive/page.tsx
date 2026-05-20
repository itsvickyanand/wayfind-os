import type { ReactNode } from "react";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  CalendarCheck,
  Plane,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { STAGE_LABEL } from "@/lib/crm";
import { PageHeader, Card, StatCard } from "@/components/ui";
import { Donut, BarList, Funnel, AreaSpark, Meter } from "@/components/charts";
import { CountUp } from "@/components/count-up";

const FUNNEL = [
  "new_inquiry",
  "qualified",
  "itinerary_shared",
  "quotation_sent",
  "negotiation",
  "booking_confirmed",
];

export default async function ExecutivePage() {
  await requirePermission("reports.revenue");

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const now = new Date();

  const [
    openQuotes,
    acceptedQuotes,
    payments,
    mtdBookings,
    activeTrips,
    overdueTasks,
    pendingApprovals,
    byStage,
    allBookings,
  ] = await Promise.all([
    prisma.quotation.aggregate({
      _sum: { total: true },
      where: { status: { in: ["draft", "sent", "pending_discount_approval"] } },
    }),
    prisma.quotation.findMany({
      where: { status: { in: ["accepted", "approved"] } },
      include: { lead: { select: { destinationInterest: true } } },
    }),
    prisma.payment.aggregate({ _sum: { amount: true } }),
    prisma.booking.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.booking.count({ where: { status: { notIn: ["trip_completed"] } } }),
    prisma.task.count({
      where: { status: { not: "done" }, dueDate: { lt: now } },
    }),
    prisma.quotation.count({ where: { status: "pending_discount_approval" } }),
    prisma.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    prisma.booking.findMany({ select: { createdAt: true } }),
  ]);

  const pipelineValue = openQuotes._sum.total ?? 0;
  const collected = payments._sum.amount ?? 0;
  const booked = acceptedQuotes.reduce((s, q) => s + q.total, 0);
  const target = 5000000;
  const stageMap = Object.fromEntries(
    byStage.map((s) => [s.stage, s._count._all]),
  );

  const destAgg: Record<string, number> = {};
  for (const q of acceptedQuotes) {
    const d = q.lead.destinationInterest || "Unspecified";
    destAgg[d] = (destAgg[d] ?? 0) + q.total;
  }
  const topDest = Object.entries(destAgg)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value]) => ({ label, value }));

  // Bookings per month, last 6 months.
  const months: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleString("en-IN", { month: "short" }),
    });
  }
  const series = months.map(
    (m) =>
      allBookings.filter(
        (b) =>
          `${b.createdAt.getFullYear()}-${b.createdAt.getMonth()}` === m.key,
      ).length,
  );

  return (
    <div className="animate-in">
      <PageHeader
        eyebrow="Leadership"
        title="Executive Dashboard"
        subtitle="Company-wide performance at a glance"
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Open Pipeline"
          value={inr(pipelineValue)}
          accent="brand"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Revenue Booked"
          value={inr(booked)}
          accent="gold"
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          label="Bookings (MTD)"
          value={<CountUp value={mtdBookings} />}
          accent="green"
          icon={<CalendarCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Active Trips"
          value={<CountUp value={activeTrips} />}
          accent="default"
          icon={<Plane className="h-5 w-5" />}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Bookings Trend
            </h2>
            <span className="text-xs text-muted">Last 6 months</span>
          </div>
          <AreaSpark data={series} />
          <div className="mt-2 flex justify-between text-xs text-muted">
            {months.map((m) => (
              <span key={m.key}>{m.label}</span>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">
            Revenue
          </h2>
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
            centerLabel={inr(collected)}
            centerSub="collected"
          />
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">
            Conversion Funnel
          </h2>
          <Funnel
            steps={FUNNEL.map((s) => ({
              label: STAGE_LABEL[s],
              value: stageMap[s] ?? 0,
            }))}
          />
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 font-display text-lg font-semibold text-foreground">
              Revenue vs Target
            </h2>
            <Meter
              label={inr(collected)}
              value={collected}
              max={target}
              valueText={`${Math.round(
                (collected / target) * 100,
              )}% of ${inr(target)}`}
            />
          </Card>
          <Card>
            <h2 className="mb-3 font-display text-lg font-semibold text-foreground">
              Needs Attention
            </h2>
            <div className="space-y-2">
              <AttnRow
                href="/tasks"
                icon={<Clock className="h-4 w-4" />}
                label="Overdue tasks"
                count={overdueTasks}
                tone={overdueTasks > 0 ? "red" : "ok"}
              />
              <AttnRow
                href="/quotations"
                icon={<AlertTriangle className="h-4 w-4" />}
                label="Pending approvals"
                count={pendingApprovals}
                tone={pendingApprovals > 0 ? "amber" : "ok"}
              />
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-4">
        <Card>
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">
            Top Destinations by Revenue
          </h2>
          <BarList items={topDest} valueFormat={(n) => inr(n)} />
        </Card>
      </div>
    </div>
  );
}

function AttnRow({
  href,
  icon,
  label,
  count,
  tone,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count: number;
  tone: "red" | "amber" | "ok";
}) {
  const c =
    tone === "red"
      ? "bg-red-50 text-red-600"
      : tone === "amber"
        ? "bg-amber-50 text-amber-600"
        : "bg-zinc-100 text-zinc-400";
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-lg border border-line bg-background/40 px-3 py-2.5 transition-colors hover:border-brand/30 hover:bg-brand-tint/30"
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg ${c}`}
      >
        {icon}
      </span>
      <span className="flex-1 text-sm text-foreground">{label}</span>
      <span className="font-display text-lg font-semibold text-foreground">
        {count}
      </span>
    </Link>
  );
}
