import Link from "next/link";
import {
  Users,
  UserRound,
  MapPin,
  Hotel,
  ArrowRight,
  Clock,
  CalendarClock,
} from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card, StatCard } from "@/components/ui";
import { CountUp } from "@/components/count-up";
import { STAGE_LABEL } from "@/lib/crm";

const PIPELINE = [
  "new_inquiry",
  "qualified",
  "itinerary_shared",
  "quotation_sent",
  "negotiation",
  "booking_confirmed",
  "trip_completed",
];

export default async function DashboardPage() {
  const user = await requireUser();

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const inAWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const [
    leadCount,
    clientCount,
    destCount,
    hotelCount,
    byStage,
    staleLeads,
    expiringQuotes,
    overdueTasks,
  ] = await Promise.all([
    prisma.lead.count(),
    prisma.client.count(),
    prisma.destination.count({ where: { deletedAt: null } }),
    prisma.hotel.count({ where: { deletedAt: null } }),
    prisma.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    prisma.lead.findMany({
      where: {
        stage: { notIn: ["lost", "cold", "trip_completed", "booking_confirmed"] },
        updatedAt: { lt: sevenDaysAgo },
      },
      orderBy: { updatedAt: "asc" },
      take: 5,
      select: {
        id: true,
        contactName: true,
        destinationInterest: true,
        stage: true,
        updatedAt: true,
      },
    }),
    prisma.quotation.findMany({
      where: {
        status: { in: ["sent", "draft"] },
        validityDate: { lte: inAWeek, gte: now },
      },
      orderBy: { validityDate: "asc" },
      take: 5,
      select: {
        id: true,
        number: true,
        validityDate: true,
        lead: { select: { contactName: true } },
      },
    }),
    prisma.task.findMany({
      where: { status: { not: "done" }, dueDate: { lt: now } },
      orderBy: { dueDate: "asc" },
      take: 5,
      include: {
        booking: {
          include: { lead: { select: { contactName: true } } },
        },
      },
    }),
  ]);

  const stageMap = Object.fromEntries(
    byStage.map((s) => [s.stage, s._count._all]),
  );
  const maxStage = Math.max(
    1,
    ...PIPELINE.map((s) => stageMap[s] ?? 0),
  );

  const kpis = [
    {
      label: "Total Leads",
      value: <CountUp value={leadCount} />,
      icon: <Users className="h-5 w-5" />,
      accent: "brand" as const,
    },
    {
      label: "Clients",
      value: <CountUp value={clientCount} />,
      icon: <UserRound className="h-5 w-5" />,
      accent: "gold" as const,
    },
    {
      label: "Destinations",
      value: <CountUp value={destCount} />,
      icon: <MapPin className="h-5 w-5" />,
      accent: "green" as const,
    },
    {
      label: "Hotels & Stays",
      value: <CountUp value={hotelCount} />,
      icon: <Hotel className="h-5 w-5" />,
      accent: "default" as const,
    },
  ];

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div>
      <section
        className="relative mb-7 overflow-hidden rounded-2xl border border-line bg-sidebar p-8 text-white shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)]"
        style={{
          backgroundImage:
            "radial-gradient(120% 110% at 100% 0%, rgba(200,16,46,0.55) 0%, transparent 55%), radial-gradient(90% 80% at 0% 100%, rgba(184,137,59,0.30) 0%, transparent 50%)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
            backgroundSize: "18px 18px",
          }}
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/55">
              {today}
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight">
              Welcome back, {user.name?.split(" ")[0] ?? "there"}.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/65">
              A clear view of inquiries in flight, trips in motion, and where
              your attention will move the needle today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/crm/leads/new"
              className="rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-white/90"
            >
              + New lead
            </Link>
            <Link
              href="/itineraries/new"
              className="rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              Build itinerary
            </Link>
          </div>
        </div>
      </section>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <StatCard key={k.label} {...k} />
        ))}
      </div>

      <Card>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Lead Pipeline
          </h2>
          <Link
            href="/crm/leads"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:gap-1.5"
          >
            View leads <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {PIPELINE.map((stage) => {
            const v = stageMap[stage] ?? 0;
            return (
              <Link
                key={stage}
                href={`/crm/leads?stage=${stage}`}
                className="group rounded-xl border border-line bg-background/40 p-4 text-center transition-colors hover:border-brand/40 hover:bg-brand-tint/40"
              >
                <div className="font-display text-2xl font-semibold text-foreground">
                  {v}
                </div>
                <div className="mt-1.5 text-[11px] font-medium leading-tight text-muted">
                  {STAGE_LABEL[stage]}
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className="h-1 rounded-full bg-brand/70"
                    style={{ width: `${Math.round((v / maxStage) * 100)}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <Clock className="h-3.5 w-3.5" />
            Stale Leads (&gt; 7 days)
          </div>
          {staleLeads.length === 0 ? (
            <p className="text-sm text-muted">All caught up.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {staleLeads.map((l) => {
                const days = Math.floor(
                  (Date.now() - l.updatedAt.getTime()) / 86400000,
                );
                return (
                  <li key={l.id}>
                    <Link
                      href={`/crm/leads/${l.id}`}
                      className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                    >
                      <span className="truncate">
                        {l.contactName}
                        <span className="ml-1 text-xs text-muted">
                          {l.destinationInterest ?? l.stage}
                        </span>
                      </span>
                      <span className="text-xs text-amber-700">
                        {days}d idle
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <CalendarClock className="h-3.5 w-3.5" />
            Quotes Expiring
          </div>
          {expiringQuotes.length === 0 ? (
            <p className="text-sm text-muted">No quotes expiring this week.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {expiringQuotes.map((q) => (
                <li key={q.id}>
                  <Link
                    href={`/quotations/${q.id}`}
                    className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                  >
                    <span className="truncate">
                      {q.number}
                      <span className="ml-1 text-xs text-muted">
                        {q.lead.contactName}
                      </span>
                    </span>
                    <span className="text-xs text-amber-700">
                      {q.validityDate?.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <Clock className="h-3.5 w-3.5" />
            Overdue Tasks
          </div>
          {overdueTasks.length === 0 ? (
            <p className="text-sm text-muted">All operational tasks on time.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {overdueTasks.map((t) => (
                <li key={t.id}>
                  <Link
                    href="/tasks"
                    className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                  >
                    <span className="truncate">
                      {t.title}
                      {t.booking?.lead?.contactName && (
                        <span className="ml-1 text-xs text-muted">
                          {t.booking.lead.contactName}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-red-600">
                      {t.dueDate
                        ? `${Math.ceil((Date.now() - new Date(t.dueDate).getTime()) / 86400000)}d late`
                        : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <QuickLink
          href="/itineraries/new"
          title="Build an itinerary"
          desc="AI free-text or master-fed builder"
        />
        <QuickLink
          href="/quotations"
          title="Quotations"
          desc="Review and send commercial offers"
        />
        <QuickLink
          href="/executive"
          title="Executive dashboard"
          desc="Company-wide performance"
        />
      </div>
    </div>
  );
}

function QuickLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(26,23,20,0.04)] transition-all hover:border-brand/30 hover:shadow-md"
    >
      <div>
        <div className="font-medium text-foreground">{title}</div>
        <div className="mt-0.5 text-xs text-muted">{desc}</div>
      </div>
      <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
    </Link>
  );
}
