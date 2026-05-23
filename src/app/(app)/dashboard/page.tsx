import Link from "next/link";
import {
  ArrowRight,
  Clock,
  CalendarClock,
  Plane,
  Sparkles,
  TrendingUp,
  Wallet,
  Trophy,
  MapPin,
  FileSignature,
  Hotel as HotelIcon,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui";
import { CountUp } from "@/components/count-up";
import { inr } from "@/lib/pricing";
import { STAGE_LABEL } from "@/lib/crm";

// Pipeline stages in conversion order. We compute drop-off rates between
// adjacent stages — the funnel a CEO actually wants to see.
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

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const inAWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  // ─── Pull everything in one Promise.all to keep page render tight ──
  const [
    leadCount,
    clientCount,
    destCount,
    hotelCount,
    byStage,
    staleLeads,
    expiringQuotes,
    overdueTasks,
    pipelineSum,
    signedThisMonth,
    signedLastMonth,
    signedAllTime,
    upcomingDepartures,
    currentlyTraveling,
    topDestinations,
    topCurators,
    aiGenerationsThisMonth,
    npsAggregate,
    recentSigned,
    leadsThisMonth,
    leadsLastMonth,
  ] = await Promise.all([
    prisma.lead.count(),
    prisma.client.count(),
    prisma.destination.count({ where: { deletedAt: null } }),
    prisma.hotel.count({ where: { deletedAt: null } }),
    prisma.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    prisma.lead.findMany({
      where: {
        stage: {
          notIn: ["lost", "cold", "trip_completed", "booking_confirmed"],
        },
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
    // PIPELINE VALUE — sum of itinerary totals still in motion
    prisma.itinerary.aggregate({
      where: {
        status: { in: ["draft", "sent"] },
      },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    // SIGNED THIS MONTH (revenue closed)
    prisma.itinerary.aggregate({
      where: {
        status: "approved",
        updatedAt: { gte: monthStart },
      },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    // SIGNED LAST MONTH (for delta)
    prisma.itinerary.aggregate({
      where: {
        status: "approved",
        updatedAt: { gte: lastMonthStart, lt: monthStart },
      },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    // ALL-TIME (used for avg deal size)
    prisma.itinerary.aggregate({
      where: { status: "approved" },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    // UPCOMING DEPARTURES (next 30 days)
    prisma.booking.findMany({
      where: {
        status: { in: ["confirmed", "in_progress"] },
        departureDate: { gte: now, lte: in30Days },
      },
      orderBy: { departureDate: "asc" },
      take: 6,
      select: {
        id: true,
        departureDate: true,
        returnDate: true,
        lead: { select: { contactName: true } },
      },
    }),
    // CURRENTLY TRAVELING
    prisma.booking.findMany({
      where: {
        status: { in: ["confirmed", "in_progress"] },
        departureDate: { lte: now },
        returnDate: { gte: now },
      },
      orderBy: { returnDate: "asc" },
      take: 5,
      select: {
        id: true,
        departureDate: true,
        returnDate: true,
        lead: { select: { contactName: true } },
      },
    }),
    // TOP DESTINATIONS (by signed itinerary count) — derived from days
    prisma.itineraryDay.groupBy({
      by: ["destinationId"],
      where: {
        destinationId: { not: null },
        itinerary: { status: { in: ["approved", "sent"] } },
      },
      _count: { _all: true },
      orderBy: { _count: { destinationId: "desc" } },
      take: 5,
    }),
    // TOP CURATORS — itinerary creators ranked by signed value this month
    prisma.itinerary.groupBy({
      by: ["createdById"],
      where: {
        status: "approved",
        updatedAt: { gte: monthStart },
        createdById: { not: null },
      },
      _sum: { totalPrice: true },
      _count: { _all: true },
      orderBy: { _sum: { totalPrice: "desc" } },
      take: 5,
    }),
    // AI generations this month (count of itineraries created with a brief)
    prisma.itinerary.count({
      where: {
        createdAt: { gte: monthStart },
        brief: { not: null },
      },
    }),
    // NPS aggregate across all bookings with a score
    prisma.booking.aggregate({
      where: { npsRating: { not: null } },
      _avg: { npsRating: true },
      _count: { _all: true },
    }),
    // RECENT SIGNED ITINERARIES (activity feed)
    prisma.itinerary.findMany({
      where: { status: "approved" },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        title: true,
        tripId: true,
        totalPrice: true,
        updatedAt: true,
        lead: { select: { contactName: true } },
        createdBy: { select: { name: true } },
      },
    }),
    // Leads this month (acquisition trend)
    prisma.lead.count({
      where: { createdAt: { gte: monthStart } },
    }),
    prisma.lead.count({
      where: { createdAt: { gte: lastMonthStart, lt: monthStart } },
    }),
  ]);

  // Resolve destination IDs → names for the "Top destinations" widget.
  const topDestIds = topDestinations
    .map((t) => t.destinationId)
    .filter((d): d is string => Boolean(d));
  const destNames = topDestIds.length
    ? await prisma.destination.findMany({
        where: { id: { in: topDestIds } },
        select: { id: true, name: true, country: true },
      })
    : [];
  const destMap = new Map(destNames.map((d) => [d.id, d]));

  // Resolve curator IDs → names
  const curatorIds = topCurators
    .map((t) => t.createdById)
    .filter((d): d is string => Boolean(d));
  const curatorRows = curatorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: curatorIds } },
        select: { id: true, name: true },
      })
    : [];
  const curatorMap = new Map(curatorRows.map((u) => [u.id, u.name]));

  const stageMap = Object.fromEntries(
    byStage.map((s) => [s.stage, s._count._all]),
  );
  const maxStage = Math.max(1, ...PIPELINE.map((s) => stageMap[s] ?? 0));

  const pipelineValue = pipelineSum._sum.totalPrice ?? 0;
  const signedValue = signedThisMonth._sum.totalPrice ?? 0;
  const lastMonthValue = signedLastMonth._sum.totalPrice ?? 0;
  const avgDealAllTime =
    signedAllTime._count._all > 0
      ? (signedAllTime._sum.totalPrice ?? 0) / signedAllTime._count._all
      : 0;
  const momRevenueDelta =
    lastMonthValue > 0
      ? Math.round(((signedValue - lastMonthValue) / lastMonthValue) * 100)
      : null;
  const momLeadsDelta =
    leadsLastMonth > 0
      ? Math.round(((leadsThisMonth - leadsLastMonth) / leadsLastMonth) * 100)
      : null;

  // Conversion funnel rates between stages.
  const conversion = PIPELINE.slice(1).map((stage, i) => {
    const prev = stageMap[PIPELINE[i]] ?? 0;
    const here = stageMap[stage] ?? 0;
    const rate = prev > 0 ? Math.round((here / prev) * 100) : 0;
    return { from: PIPELINE[i], to: stage, rate, here, prev };
  });

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div>
      {/* ── HERO HEADER ───────────────────────────────────────────────── */}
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
              {signedThisMonth._count._all > 0
                ? `${signedThisMonth._count._all} ${signedThisMonth._count._all === 1 ? "trip" : "trips"} signed this month · ${inr(signedValue)} closed · `
                : "No trips signed yet this month — "}
              {currentlyTraveling.length > 0 &&
                `${currentlyTraveling.length} guests currently traveling · `}
              {upcomingDepartures.length > 0 &&
                `${upcomingDepartures.length} departures in the next 30 days`}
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

      {/* ── CEO METRICS ROW ───────────────────────────────────────────── */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          icon={<Wallet className="h-4 w-4" />}
          label="Pipeline value"
          primary={inr(pipelineValue)}
          secondary={`${pipelineSum._count._all} live ${pipelineSum._count._all === 1 ? "itinerary" : "itineraries"}`}
          accent="brand"
        />
        <MetricCard
          icon={<FileSignature className="h-4 w-4" />}
          label="Signed (this month)"
          primary={inr(signedValue)}
          secondary={`${signedThisMonth._count._all} signed`}
          delta={momRevenueDelta}
          accent="green"
        />
        <MetricCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Avg deal size"
          primary={inr(avgDealAllTime)}
          secondary={`${signedAllTime._count._all} signed all-time`}
          accent="gold"
        />
        <MetricCard
          icon={<Sparkles className="h-4 w-4" />}
          label="AI itineraries (MTD)"
          primary={<CountUp value={aiGenerationsThisMonth} />}
          secondary="auto-generated this month"
          accent="default"
        />
      </div>

      {/* ── SECONDARY KPIs ────────────────────────────────────────────── */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          icon={<Users className="h-4 w-4" />}
          label="Leads (MTD)"
          primary={<CountUp value={leadsThisMonth} />}
          secondary={`${leadCount} total · ${clientCount} returning clients`}
          delta={momLeadsDelta}
          tone="muted"
        />
        <MetricCard
          icon={<Plane className="h-4 w-4" />}
          label="Currently traveling"
          primary={<CountUp value={currentlyTraveling.length} />}
          secondary={`${upcomingDepartures.length} departures next 30d`}
          tone="muted"
        />
        <MetricCard
          icon={<MapPin className="h-4 w-4" />}
          label="Destinations live"
          primary={<CountUp value={destCount} />}
          secondary={`${hotelCount} hotels in catalogue`}
          tone="muted"
        />
        <MetricCard
          icon={<HotelIcon className="h-4 w-4" />}
          label="Client NPS"
          primary={
            npsAggregate._count._all > 0
              ? `${(npsAggregate._avg.npsRating ?? 0).toFixed(1)} / 10`
              : "—"
          }
          secondary={`${npsAggregate._count._all} responses`}
          tone="muted"
        />
      </div>

      {/* ── PIPELINE FUNNEL + CONVERSION ──────────────────────────────── */}
      <Card>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Lead pipeline
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Funnel by stage with stage-to-stage conversion
            </p>
          </div>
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
        {/* Conversion rates between stages */}
        <div className="mt-4 hidden flex-wrap gap-2 text-[11px] text-muted lg:flex">
          {conversion.map((c) => (
            <span
              key={`${c.from}-${c.to}`}
              className="rounded-full border border-line bg-background/40 px-2.5 py-0.5"
            >
              {STAGE_LABEL[c.from]} → {STAGE_LABEL[c.to]}:{" "}
              <strong
                className={c.rate >= 50 ? "text-emerald-700" : c.rate >= 20 ? "text-amber-700" : "text-rose-700"}
              >
                {c.rate}%
              </strong>
            </span>
          ))}
        </div>
      </Card>

      {/* ── OPERATIONS: DEPARTURES + TRAVELING + TOP DESTS ───────────── */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <CalendarClock className="h-3.5 w-3.5" />
              Upcoming departures
            </div>
            <Link
              href="/bookings/calendar"
              className="text-xs font-medium text-brand hover:underline"
            >
              Calendar →
            </Link>
          </div>
          {upcomingDepartures.length === 0 ? (
            <p className="text-sm text-muted">No departures in the next 30 days.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {upcomingDepartures.map((b) => {
                const days = Math.ceil(
                  (new Date(b.departureDate!).getTime() - now.getTime()) /
                    86400000,
                );
                return (
                  <li key={b.id}>
                    <Link
                      href={`/bookings/${b.id}`}
                      className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                    >
                      <span className="truncate">
                        {b.lead?.contactName ?? "—"}
                        <span className="ml-1 text-xs text-muted">
                          {b.departureDate?.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </span>
                      <span className="text-xs font-medium text-foreground">
                        {days <= 0 ? "Today" : `in ${days}d`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <Plane className="h-3.5 w-3.5" />
              Currently traveling
            </div>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              {currentlyTraveling.length} live
            </span>
          </div>
          {currentlyTraveling.length === 0 ? (
            <p className="text-sm text-muted">No clients on the road right now.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {currentlyTraveling.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/bookings/${b.id}`}
                    className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/30 px-3 py-2 hover:border-emerald-400"
                  >
                    <span className="truncate">{b.lead?.contactName ?? "—"}</span>
                    <span className="text-xs text-emerald-700">
                      returns{" "}
                      {b.returnDate?.toLocaleDateString("en-IN", {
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
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <MapPin className="h-3.5 w-3.5" />
            Top destinations
          </div>
          {topDestinations.length === 0 ? (
            <p className="text-sm text-muted">Not enough data yet.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {topDestinations.map((t) => {
                const d = destMap.get(t.destinationId!);
                const max = topDestinations[0]?._count._all ?? 1;
                const pct = Math.round((t._count._all / max) * 100);
                return (
                  <li
                    key={t.destinationId}
                    className="rounded-lg border border-line bg-background/40 px-3 py-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate font-medium text-foreground">
                        {d?.name ?? "—"}
                      </span>
                      <span className="text-xs text-muted">
                        {t._count._all} days
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-line">
                      <div
                        className="h-1 rounded-full bg-brand/70"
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

      {/* ── PERFORMANCE: CURATORS + RECENT SIGNS ──────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Trophy className="h-3.5 w-3.5" />
            Top curators (this month)
          </div>
          {topCurators.length === 0 ? (
            <p className="text-sm text-muted">No signed itineraries yet this month.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {topCurators.map((c, i) => {
                const name = curatorMap.get(c.createdById!) ?? "—";
                return (
                  <li
                    key={c.createdById}
                    className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2"
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                          i === 0
                            ? "bg-amber-100 text-amber-900"
                            : i === 1
                              ? "bg-zinc-200 text-zinc-800"
                              : i === 2
                                ? "bg-orange-100 text-orange-900"
                                : "bg-line text-muted"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className="font-medium text-foreground">{name}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold text-foreground">
                        {inr(c._sum.totalPrice ?? 0)}
                      </span>
                      <span className="text-[10px] text-muted">
                        {c._count._all} signed
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <FileSignature className="h-3.5 w-3.5" />
              Recent signed itineraries
            </div>
            <Link
              href="/itineraries"
              className="text-xs font-medium text-brand hover:underline"
            >
              All itineraries →
            </Link>
          </div>
          {recentSigned.length === 0 ? (
            <p className="text-sm text-muted">No signed itineraries yet.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {recentSigned.map((it) => {
                const ago = relativeTime(it.updatedAt);
                return (
                  <li key={it.id}>
                    <Link
                      href={`/itineraries/${it.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium text-foreground">
                          {it.title ?? "Untitled"}
                        </span>
                        <span className="ml-2 text-xs text-muted">
                          {it.lead?.contactName ?? "—"}
                          {it.tripId && ` · ${it.tripId}`}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-semibold text-foreground">
                          {inr(it.totalPrice)}
                        </span>
                        <span className="text-[10px] text-muted">
                          {it.createdBy?.name ?? "—"} · {ago}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* ── ACTION ITEMS (compact) ────────────────────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <Clock className="h-3.5 w-3.5" />
            Stale leads (&gt; 7 days)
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
                      <span className="text-xs text-amber-700">{days}d idle</span>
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
            Quotes expiring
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
            Overdue tasks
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

      {/* ── QUICK LINKS ───────────────────────────────────────────────── */}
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
          desc="Company-wide performance reports"
        />
      </div>
    </div>
  );
}

// ─── Local UI helpers ────────────────────────────────────────────────────

function MetricCard({
  icon,
  label,
  primary,
  secondary,
  delta,
  accent = "default",
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  primary: React.ReactNode;
  secondary?: string;
  delta?: number | null;
  accent?: "brand" | "gold" | "green" | "default";
  tone?: "default" | "muted";
}) {
  const accentRing =
    accent === "brand"
      ? "bg-brand-tint text-brand"
      : accent === "gold"
        ? "bg-amber-100 text-amber-900"
        : accent === "green"
          ? "bg-emerald-100 text-emerald-700"
          : "bg-line text-muted";
  return (
    <div
      className={`rounded-2xl border bg-surface p-5 shadow-[0_1px_3px_rgba(26,23,20,0.04)] ${
        tone === "muted" ? "border-line/70" : "border-line"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${accentRing}`}
          >
            {icon}
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {label}
          </span>
        </div>
        {delta !== null && delta !== undefined && (
          <span
            className={`text-[11px] font-semibold ${
              delta > 0
                ? "text-emerald-700"
                : delta < 0
                  ? "text-rose-700"
                  : "text-muted"
            }`}
          >
            {delta > 0 ? "▲ " : delta < 0 ? "▼ " : ""}
            {Math.abs(delta)}% MoM
          </span>
        )}
      </div>
      <div className="mt-3 font-display text-2xl font-semibold leading-tight text-foreground">
        {primary}
      </div>
      {secondary && (
        <div className="mt-1 text-[11px] text-muted">{secondary}</div>
      )}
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

function relativeTime(d: Date) {
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
