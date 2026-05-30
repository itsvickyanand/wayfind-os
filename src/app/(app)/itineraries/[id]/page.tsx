import { notFound } from "next/navigation";
import Link from "next/link";
import { Sun, Sunset, Moon, MapPin, Hotel as HotelIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { cover } from "@/lib/cover";
import {
  Card,
  Input,
  Textarea,
  Select,
  Field,
  Button,
  Badge,
} from "@/components/ui";
import {
  updateDay,
  setItineraryStatus,
  newItineraryVersion,
  setItineraryDeparture,
} from "../actions";
import { createQuotationFromItinerary } from "@/app/(app)/quotations/actions";
import { sendPortalInvite } from "@/app/(app)/crm/leads/actions";
import QRCode from "qrcode";
import { portalLink } from "@/lib/url";
import { buildInviteMessage } from "@/lib/whatsapp";
import { InviteShare, type InviteSession } from "@/components/invite-share";
import { WeatherStrip, WeatherEmptyState } from "@/components/weather-strip";

type DayItems = {
  activityIds?: string[];
  morning?: string;
  afternoon?: string;
  evening?: string;
  meals?: string;
  destinationName?: string;
  hotelName?: string;
};

const statusColor = (s: string): "green" | "blue" | "amber" | "gray" =>
  s === "approved"
    ? "green"
    : s === "sent"
      ? "blue"
      : s === "internal_review"
        ? "amber"
        : "gray";

export default async function ItineraryDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("itinerary.create");

  const it = await prisma.itinerary.findUnique({
    where: { id },
    include: {
      lead: true,
      days: { orderBy: { dayNumber: "asc" } },
      quotations: true,
    },
  });
  if (!it) notFound();

  const canEdit = await can("itinerary.edit");
  const canQuote = await can("quotation.create");
  const canInvite = await can("itinerary.send_to_client");

  const activeSessions = canInvite
    ? await prisma.portalSession.findMany({
        where: {
          leadId: it.leadId,
          expiresAt: { gte: new Date() },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      })
    : [];

  const inviteAction = sendPortalInvite.bind(null, it.leadId);

  const latestInvite: InviteSession | null =
    activeSessions[0]
      ? await (async () => {
          const ps = activeSessions[0];
          const url = await portalLink(ps.token, ps.otp);
          const qr = await QRCode.toDataURL(url, { width: 256, margin: 1 });
          const message = buildInviteMessage({
            clientName: it.lead.contactName,
            curatorName: "WayFind Trips",
            link: url,
            otp: ps.otp,
          });
          const digits =
            it.lead.phone?.replace(/[^0-9]/g, "") ?? "";
          const wa = digits
            ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
            : `https://wa.me/?text=${encodeURIComponent(message)}`;
          const email = `mailto:${it.lead.email ?? ""}?subject=${encodeURIComponent(
            "Your private journey with WayFind Trips",
          )}&body=${encodeURIComponent(message)}`;
          return {
            id: ps.id,
            token: ps.token,
            otp: ps.otp,
            verified: ps.verified,
            expiresAt: ps.expiresAt.toISOString(),
            fullUrl: url,
            qrDataUrl: qr,
            whatsappHref: wa,
            emailHref: email,
            message,
          };
        })()
      : null;

  const destIds: string[] = it.destinationIds
    ? JSON.parse(it.destinationIds)
    : [];
  const [hotels, activities, destObjs] = await Promise.all([
    prisma.hotel.findMany({
      where: { deletedAt: null, status: "active" },
      select: { id: true, name: true, destinationId: true, starRating: true },
    }),
    prisma.activity.findMany({
      where: { deletedAt: null, status: "active" },
      select: {
        id: true,
        name: true,
        destinationId: true,
        priceAdult: true,
      },
    }),
    prisma.destination.findMany({
      where: { id: { in: destIds } },
      select: { id: true, name: true, country: true, coverUrl: true },
    }),
  ]);

  // Also fetch covers for any day destinations not already in destObjs.
  const dayDestIds = it.days
    .map((d) => d.destinationId)
    .filter(Boolean) as string[];
  const extraIds = dayDestIds.filter(
    (id) => !destObjs.some((d) => d.id === id),
  );
  const extraDests = extraIds.length
    ? await prisma.destination.findMany({
        where: { id: { in: extraIds } },
        select: { id: true, name: true, country: true, coverUrl: true },
      })
    : [];
  const allDests = [...destObjs, ...extraDests];
  const destMap = new Map(allDests.map((d) => [d.id, d]));

  // Weather forecast per day. Open-Meteo gives us 16 days of daily
  // forecast; if departureDate is unset or out-of-window, we still
  // render the day cards — they just don't include a weather strip.
  const { forecastForDates, tripDates } = await import("@/lib/weather");
  const forecastByDay: Record<
    number,
    Awaited<ReturnType<typeof forecastForDates>> extends (infer T)[] | null
      ? T
      : never
  > = {};
  const dayDates = tripDates(it.departureDate, it.days.length);
  if (dayDates.length && it.departureDate) {
    // Group day indices by destination so each destination only gets a
    // single Open-Meteo call (Open-Meteo doesn't charge, but minimising
    // calls keeps the page render fast).
    const byDest = new Map<string, number[]>();
    for (let i = 0; i < it.days.length; i++) {
      const d = it.days[i];
      const destId = d.destinationId ?? destIds[0] ?? null;
      const destName = destId ? destMap.get(destId)?.name : allDests[0]?.name;
      if (!destName) continue;
      if (!byDest.has(destName)) byDest.set(destName, []);
      byDest.get(destName)!.push(i);
    }
    await Promise.all(
      Array.from(byDest.entries()).map(async ([destName, idxs]) => {
        const datesForDest = idxs.map((i) => dayDates[i]);
        const fc = await forecastForDates(destName, datesForDest);
        if (!fc) return;
        for (let i = 0; i < idxs.length; i++) {
          const dayNumber = it.days[idxs[i]].dayNumber;
          if (fc[i]) forecastByDay[dayNumber] = fc[i];
        }
      }),
    );
  }

  const newVersionAction = newItineraryVersion.bind(null, id);
  const totalDays = it.days.length;
  const otherVersions = await prisma.itinerary.findMany({
    where: { leadId: it.leadId, NOT: { id } },
    orderBy: { version: "asc" },
    select: { id: true, version: true, status: true },
  });
  const heroDest = destObjs[0];
  const heroCover = cover(
    heroDest?.name ?? it.title ?? "trip",
    heroDest?.coverUrl,
  );

  return (
    <div>
      {/* Editorial hero */}
      <section
        className="relative mb-8 overflow-hidden rounded-2xl border border-line text-white shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)]"
        style={heroCover.style}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={heroCover.overlay}
        />
        <div className="relative flex flex-col gap-6 p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/55">
              <span>Itinerary · v{it.version}</span>
              {it.tripId && (
                <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] tracking-[0.18em] text-white/85 ring-1 ring-inset ring-white/15">
                  #{it.tripId}
                </span>
              )}
              <Badge color={statusColor(it.status)}>{it.status}</Badge>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight">
              {it.title ?? "Itinerary"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white/70">
              <span>For {it.lead.contactName}</span>
              <span className="text-white/30">·</span>
              <span>
                {it.lead.paxAdults} Adults
                {it.lead.paxChildren ? `, ${it.lead.paxChildren} Children` : ""}
              </span>
              <span className="text-white/30">·</span>
              <span>
                {totalDays} day{totalDays !== 1 && "s"}
              </span>
            </div>
            {destObjs.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {destObjs.map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/85 ring-1 ring-inset ring-white/10"
                  >
                    <MapPin className="h-3 w-3" />
                    {d.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="rounded-xl bg-white/10 px-5 py-3 text-right ring-1 ring-inset ring-white/10">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/55">
                Estimated Price
              </div>
              <div className="font-display text-2xl font-semibold">
                {inr(it.totalPrice)}
              </div>
            </div>
            <a
              href={`/api/pdf/itinerary/${id}`}
              target="_blank"
              className="rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              Print / PDF
            </a>
          </div>
        </div>
      </section>

      {/* AI v2 — curator's notes (assumptions, clarifying questions, validation) */}
      <CuratorNotes itinerary={it} />

      {/* Weather forecast banner — empty state if no departureDate */}
      {!it.departureDate ? (
        <div className="mb-6">
          <WeatherEmptyState />
        </div>
      ) : Object.keys(forecastByDay).length === 0 ? (
        <div className="mb-6 rounded-2xl border border-dashed border-line bg-background/30 px-5 py-3 text-xs text-muted">
          <span className="font-medium text-foreground">Weather forecast:</span>{" "}
          departure date is more than 16 days away, or beyond Open-Meteo&rsquo;s
          forecast horizon. We&rsquo;ll refresh closer to departure.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Days timeline */}
        <div className="space-y-4 lg:col-span-2">
          {it.days.map((d, idx) => {
            let items: DayItems = {};
            try {
              items = d.items ? JSON.parse(d.items) : {};
            } catch {}
            const dayDest = d.destinationId;
            const hotelOpts = hotels.filter(
              (h) => !dayDest || h.destinationId === dayDest,
            );
            const actOpts = activities.filter(
              (a) => !dayDest || a.destinationId === dayDest,
            );
            const selected = new Set(items.activityIds ?? []);
            const saveDay = updateDay.bind(null, id, d.id);
            const hotelName =
              hotels.find((h) => h.id === d.hotelId)?.name ?? items.hotelName;

            return (
              <article
                key={d.id}
                className="relative rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(26,23,20,0.04),0_8px_24px_-12px_rgba(26,23,20,0.08)]"
              >
                {/* Timeline gutter — destination-tinted */}
                <div
                  className="absolute left-6 top-6 hidden h-12 w-12 items-center justify-center overflow-hidden rounded-xl font-display text-xl font-semibold text-white shadow-sm sm:flex"
                  style={
                    cover(
                      items.destinationName ?? `day-${d.dayNumber}`,
                      d.destinationId
                        ? destMap.get(d.destinationId)?.coverUrl
                        : null,
                    ).style
                  }
                >
                  <span className="relative drop-shadow">{d.dayNumber}</span>
                </div>
                {idx < it.days.length - 1 && (
                  <span className="absolute left-12 top-[5.5rem] hidden h-[calc(100%-3rem)] w-px bg-line sm:block" />
                )}

                <div className="sm:pl-16">
                  <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                    Day {d.dayNumber}
                    {items.destinationName && (
                      <>
                        <span className="text-line">·</span>
                        <span className="text-brand">
                          {items.destinationName}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-semibold text-foreground">
                    {hotelName ? (
                      <span className="inline-flex items-center gap-2">
                        <HotelIcon className="h-4 w-4 text-muted" />
                        Stay at {hotelName}
                      </span>
                    ) : (
                      "Plan the day"
                    )}
                  </h3>

                  {forecastByDay[d.dayNumber] && (
                    <div className="mt-3">
                      <WeatherStrip forecast={forecastByDay[d.dayNumber]!} />
                    </div>
                  )}

                  <form action={saveDay} className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Hotel">
                        <Select
                          name="hotelId"
                          defaultValue={d.hotelId ?? ""}
                          disabled={!canEdit}
                        >
                          <option value="">— None —</option>
                          {hotelOpts.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} ({h.starRating}★)
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Meals">
                        <Input
                          name="meals"
                          defaultValue={items.meals ?? ""}
                          disabled={!canEdit}
                          placeholder="Breakfast, Dinner"
                        />
                      </Field>
                    </div>

                    {actOpts.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                          Activities
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {actOpts.map((a) => {
                            const checked = selected.has(a.id);
                            return (
                              <label
                                key={a.id}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                                  checked
                                    ? "border-brand/40 bg-brand-tint/40"
                                    : "border-line bg-background/40 hover:border-zinc-300"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    name="activityIds"
                                    value={a.id}
                                    defaultChecked={checked}
                                    disabled={!canEdit}
                                    className="accent-brand"
                                  />
                                  {a.name}
                                </span>
                                <span className="text-xs text-muted">
                                  {inr(a.priceAdult)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <SlotField
                        icon={<Sun className="h-3.5 w-3.5" />}
                        label="Morning"
                      >
                        <Textarea
                          name="morning"
                          rows={2}
                          defaultValue={items.morning ?? ""}
                          disabled={!canEdit}
                        />
                      </SlotField>
                      <SlotField
                        icon={<Sunset className="h-3.5 w-3.5" />}
                        label="Afternoon"
                      >
                        <Textarea
                          name="afternoon"
                          rows={2}
                          defaultValue={items.afternoon ?? ""}
                          disabled={!canEdit}
                        />
                      </SlotField>
                      <SlotField
                        icon={<Moon className="h-3.5 w-3.5" />}
                        label="Evening"
                      >
                        <Textarea
                          name="evening"
                          rows={2}
                          defaultValue={items.evening ?? ""}
                          disabled={!canEdit}
                        />
                      </SlotField>
                    </div>

                    <Field label="Notes">
                      <Input
                        name="notes"
                        defaultValue={d.notes ?? ""}
                        disabled={!canEdit}
                      />
                    </Field>
                    {canEdit && (
                      <Button type="submit" size="sm">
                        Save Day {d.dayNumber}
                      </Button>
                    )}
                  </form>
                </div>
              </article>
            );
          })}
        </div>

        {/* Right rail — sticky AND internally scrollable so long
            content (workflow + share + portal invites) doesn't get cut
            off at the viewport bottom. `pr-1` keeps scrollbar from
            hugging the card border. */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          <Card>
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              Estimated Price
            </div>
            <div
              className="mt-2 font-display text-4xl font-semibold"
              style={{
                background:
                  "linear-gradient(90deg, var(--brand) 0%, var(--gold) 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              {inr(it.totalPrice)}
            </div>
            <div className="mt-2 text-xs text-muted">
              Incl. markup {inr(it.markup)} + GST. Auto-recalculates on each
              day save.
            </div>
            {it.seasonMultiplier !== 1 && it.seasonName && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                Season: {it.seasonName} ×{it.seasonMultiplier}
              </div>
            )}
            {canEdit && (
              <form
                action={setItineraryDeparture.bind(null, id)}
                className="mt-3 flex items-end gap-2"
              >
                <Field label="Departure">
                  <Input
                    name="departureDate"
                    type="date"
                    defaultValue={
                      it.departureDate
                        ? new Date(it.departureDate)
                            .toISOString()
                            .slice(0, 10)
                        : ""
                    }
                  />
                </Field>
                <Button type="submit" size="sm" variant="secondary">
                  Set
                </Button>
              </form>
            )}
          </Card>

          {canEdit && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Workflow
              </div>
              <div className="flex flex-col gap-1.5">
                {["draft", "internal_review", "approved", "sent"].map((st) => {
                  const action = setItineraryStatus.bind(null, id, st);
                  const active = it.status === st;
                  return (
                    <form key={st} action={action}>
                      <button
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          active
                            ? "border-brand/40 bg-brand-tint/40 font-medium text-brand"
                            : "border-line text-foreground hover:bg-background/60"
                        }`}
                        disabled={active}
                      >
                        <span className="capitalize">
                          {st.replace("_", " ")}
                        </span>
                        {active && <span className="text-brand">✓</span>}
                      </button>
                    </form>
                  );
                })}
                <form action={newVersionAction} className="mt-2">
                  <Button type="submit" variant="secondary" size="sm">
                    Create new version
                  </Button>
                </form>
                {otherVersions.length > 0 && (
                  <div className="mt-3 border-t border-line pt-3">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Compare with
                    </div>
                    <ul className="space-y-1 text-sm">
                      {otherVersions.map((v) => (
                        <li key={v.id}>
                          <Link
                            href={`/itineraries/${id}/diff/${v.id}`}
                            className="text-brand hover:underline"
                          >
                            v{v.version} ({v.status})
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}

          {canInvite && (
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-medium uppercase tracking-wider text-muted">
                  Share with client
                </div>
                <form action={inviteAction}>
                  <Button type="submit" size="sm" variant="secondary">
                    {latestInvite ? "+ New invite" : "Generate link"}
                  </Button>
                </form>
              </div>
              {latestInvite ? (
                <InviteShare session={latestInvite} />
              ) : (
                <p className="text-xs text-muted">
                  No active invite yet. Generate one and share via WhatsApp,
                  email, link, or QR.
                </p>
              )}
            </Card>
          )}

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Quotations
            </div>
            {it.quotations.length === 0 ? (
              <p className="mb-3 text-sm text-muted">
                No quotation generated yet.
              </p>
            ) : (
              <ul className="mb-3 space-y-1.5 text-sm">
                {it.quotations.map((q) => (
                  <li key={q.id}>
                    <Link
                      href={`/quotations/${q.id}`}
                      className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 transition-colors hover:border-brand/30"
                    >
                      <span className="text-foreground">{q.number}</span>
                      <span className="text-xs text-muted">
                        {inr(q.total)} · {q.status}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {canQuote && (
              <form action={createQuotationFromItinerary.bind(null, id)}>
                <Button type="submit" size="sm">
                  Generate quotation
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function SlotField({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type ValidationIssueDTO = {
  level: "error" | "warning";
  code: string;
  dayNumber?: number;
  message: string;
};

function CuratorNotes({
  itinerary,
}: {
  itinerary: {
    assumptions?: string | null;
    clarifyingQuestions?: string | null;
    validationReport?: string | null;
    signatureMoments?: string | null;
  };
}) {
  const assumptions = safeJson<string[]>(itinerary.assumptions, []);
  const questions = safeJson<string[]>(itinerary.clarifyingQuestions, []);
  const moments = safeJson<{ stay: string; moment: string; why: string }[]>(
    itinerary.signatureMoments,
    [],
  );
  const validation = safeJson<{
    passed: boolean;
    issues: ValidationIssueDTO[];
    retried?: number;
  }>(itinerary.validationReport, { passed: true, issues: [] });

  if (
    assumptions.length === 0 &&
    questions.length === 0 &&
    moments.length === 0 &&
    validation.issues.length === 0
  ) {
    return null;
  }

  const errors = validation.issues.filter((i) => i.level === "error");
  const warnings = validation.issues.filter((i) => i.level === "warning");

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
      {validation.issues.length > 0 && (
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">
              AI validation
            </div>
            <Badge color={errors.length > 0 ? "red" : warnings.length > 0 ? "amber" : "green"}>
              {errors.length > 0
                ? `${errors.length} error${errors.length === 1 ? "" : "s"}`
                : warnings.length > 0
                  ? `${warnings.length} note${warnings.length === 1 ? "" : "s"}`
                  : "Clean"}
            </Badge>
          </div>
          {typeof validation.retried === "number" && validation.retried > 0 && (
            <div className="mb-2 text-[11px] text-muted">
              Auto-retried {validation.retried}× before this draft.
            </div>
          )}
          <ul className="space-y-1.5 text-xs">
            {validation.issues.map((i, idx) => (
              <li
                key={idx}
                className={
                  i.level === "error"
                    ? "text-rose-700"
                    : "text-amber-800"
                }
              >
                <span className="font-mono text-[10px] uppercase">
                  [{i.level}
                  {i.dayNumber ? ` · day ${i.dayNumber}` : ""}]
                </span>{" "}
                {i.message}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {assumptions.length > 0 && (
        <Card>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Curator assumptions
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
            {assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </Card>
      )}
      {questions.length > 0 && (
        <Card>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Clarify with client
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Card>
      )}
      {moments.length > 0 && (
        <Card>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Signature moments
          </div>
          <ul className="space-y-2 text-sm">
            {moments.map((m, i) => (
              <li key={i}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {m.stay}
                </div>
                <div className="font-medium text-foreground">{m.moment}</div>
                <div className="text-xs text-muted">{m.why}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
