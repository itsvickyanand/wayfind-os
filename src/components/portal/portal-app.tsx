"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Sun,
  Sunset,
  Moon,
  Sparkles,
  CheckCircle2,
  Phone,
  Mail,
  MessageCircle,
  Plane,
  Hotel as HotelIcon,
  MapPin,
} from "lucide-react";
import { cover } from "@/lib/cover";
import type { DailyForecast } from "@/lib/weather";
import { WeatherStrip } from "@/components/weather-strip";
import type { RefineResult, RefineSection } from "@/lib/ai-refine";
import { AiSuggestButton } from "@/components/portal/ai-suggest";
import { StickyTripHeader } from "@/components/portal/v2/sticky-trip-header";
import { PillarNav, type Pillar } from "@/components/portal/v2/pillar-nav";
import { TripOverview } from "@/components/portal/v2/trip-overview";
import { FloatingConcierge } from "@/components/portal/v2/floating-concierge";
import { StaysPillar } from "@/components/portal/v2/pillars/stays-pillar";
import { JourneySlider } from "@/components/portal/v2/journey-slider";
import { heroStockImage } from "@/lib/stock-images";
import { ExperiencesPillar } from "@/components/portal/v2/pillars/experiences-pillar";
import { PracticalPillar } from "@/components/portal/v2/pillars/practical-pillar";
import { CinematicGallery, ThumbnailStrip } from "@/components/portal/gallery";
import { Reveal, ParallaxImage, CountUp } from "@/components/portal/motion";

type Hotel = {
  id: string;
  name: string;
  destinationId: string;
  starRating: number;
  contractedRate: number;
  amenities?: string | null;
  roomTypes?: string | null;
  imageUrls?: string | null;
};
type Activity = {
  id: string;
  name: string;
  destinationId: string;
  priceAdult: number;
  priceChild: number;
  description?: string | null;
  duration?: string | null;
  imageUrls?: string | null;
};
type RestaurantSuggestion = {
  name: string;
  subArea: string;
  cuisine: string;
  why: string;
  reservationNote?: string;
};
type ExternalSuggestion = {
  type: string;
  name: string;
  subArea?: string;
  why: string;
};
type SignatureMoment = { stay: string; moment: string; why: string };
type AlternateOption = { dayNumber: number; swap: string; reason: string };
type FlightSuggestion = {
  leg: string;
  carrier: string;
  flightNumber: string;
  depart: string;
  arrive: string;
  durationHrs?: number;
  note?: string;
};
type Day = {
  id: string;
  dayNumber: number;
  dayTitle: string;
  destinationId: string | null;
  destinationName: string;
  hotelId: string | null;
  activityIds: string[];
  morning: string;
  afternoon: string;
  evening: string;
  meals: string;
  notes: string;
  pacingTag?: string;
  restaurantSuggestions?: RestaurantSuggestion[];
  externalSuggestions?: ExternalSuggestion[];
};

function parseImages(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr.filter(Boolean) : [];
  } catch {
    return [];
  }
}

type Consultant =
  | {
      name: string;
      email: string | null;
      phone: string | null;
    }
  | null
  | undefined;

type Props = {
  token: string;
  lead: { name: string; adults: number; children: number; infants: number };
  itinerary: {
    id: string;
    title: string;
    subtitle: string;
    narrative: string;
    version: number;
    status: string;
    totalPrice: number;
    days: Day[];
    signatureMoments?: SignatureMoment[];
    preDepartureChecklist?: string[];
    alternates?: AlternateOption[];
    flightSuggestions?: FlightSuggestion[];
  };
  masters: {
    hotels: Hotel[];
    activities: Activity[];
    markupPercent: number;
    gstRate: number;
    multiplier: number;
  };
  quotationTotal: number;
  documents: {
    id: string;
    name: string;
    type: string;
    url: string;
    source: string;
  }[];
  messages: { id: string; sender: string; body: string; at: string }[];
  approved: boolean;
  // URL of the counter-signed DocuSign PDF, if signing has completed. Used
  // to surface a "Download signed agreement" CTA on the SealedBanner.
  signedPdfUrl?: string | null;
  // Open-Meteo daily forecast keyed by dayNumber. Falsy entries indicate
  // either no departure date set, dates beyond the 16-day API horizon, or
  // missing destination coordinates — the UI renders without a weather card.
  forecastByDay?: Record<number, DailyForecast | undefined>;
  // Server action wired up when AI is configured. When undefined, the
  // AI Suggest buttons are simply not rendered (graceful degrade).
  refineSuggestion?: (
    token: string,
    section: RefineSection,
    userInstruction: string,
    dayNumber?: number,
  ) => Promise<RefineResult>;
  consultant?: Consultant;
  submitChanges?: (
    token: string,
    itineraryId: string,
    payloadJson: string,
  ) => Promise<void>;
  approve?: (token: string, itineraryId: string) => Promise<void>;
  authorizeAndSign?: (
    token: string,
    itineraryId: string,
  ) => Promise<
    | { ok: true; signingUrl: string; envelopeId: string }
    | {
        ok: false;
        reason: "not_configured" | "consent_required" | "error";
        message: string;
        consentUrl?: string;
      }
  >;
  sendMessage?: (token: string, formData: FormData) => Promise<void>;
  uploadDoc?: (token: string, formData: FormData) => Promise<void>;
  destinationCovers?: Record<string, { name: string; coverUrl: string | null }>;
  booking?: {
    id: string;
    npsRating: number | null;
    status: string;
    departureDate?: string | null;
    returnDate?: string | null;
  } | null;
  supplierBookings?: {
    id: string;
    service: string;
    supplierName: string;
    confirmationNumber: string | null;
    status: string;
    fromDate: string | null;
    toDate: string | null;
    contactPerson: string | null;
    contactPhone: string | null;
  }[];
  travellers?: {
    firstName: string;
    lastName: string;
    type: string;
    passportNumber: string | null;
    passportExpiry: string | null;
  }[];
  destinationNotes?: {
    name: string;
    weather: string;
    currency: string;
    voltage: string;
    language: string;
    timezone: string;
    emergency: string;
    customs: string;
  }[];
  submitNps?: (
    token: string,
    bookingId: string,
    formData: FormData,
  ) => Promise<void>;
};

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const usd = (n: number, fx = 83) =>
  "$" + Math.round(n / fx).toLocaleString("en-US");

export function PortalApp(props: Props) {
  return <PortalAppInner {...props} />;
}

function PortalAppInner({
  token,
  lead,
  itinerary,
  masters,
  quotationTotal,
  documents,
  messages,
  approved,
  signedPdfUrl,
  forecastByDay,
  refineSuggestion,
  consultant,
  submitChanges,
  approve,
  authorizeAndSign,
  sendMessage,
  uploadDoc,
  destinationCovers = {},
  booking,
  supplierBookings = [],
  travellers = [],
  destinationNotes = [],
  submitNps,
}: Props) {
  // R1 — tab state removed; sections are anchored and rendered together.
  // The unused-prefix _ keeps deps-of-effects clear if other code refers
  // to these values later. briefActive is kept since it still tints copy.
  const daysUntilDeparture = (() => {
    if (!booking?.departureDate) return null;
    const dep = new Date(booking.departureDate);
    return Math.ceil((dep.getTime() - Date.now()) / 86400000);
  })();
  const _briefActive =
    daysUntilDeparture !== null && daysUntilDeparture <= 14 && daysUntilDeparture >= -2;
  void _briefActive;
  const [pax, setPax] = useState({
    adults: lead.adults,
    children: lead.children,
  });
  const [sel, setSel] = useState<
    Record<string, { hotelId: string | null; activityIds: string[] }>
  >(
    Object.fromEntries(
      itinerary.days.map((d) => [
        d.id,
        { hotelId: d.hotelId, activityIds: [...d.activityIds] },
      ]),
    ),
  );
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const [submitted, setSubmitted] = useState(false);
  const [approving, setApproving] = useState(false);
  // DocuSign embedded signing state
  const [signing, setSigning] = useState<
    | { stage: "idle" }
    | { stage: "preparing" }
    | { stage: "ready"; url: string; envelopeId: string }
    | { stage: "error"; message: string; consentUrl?: string }
  >({ stage: "idle" });

  const hotelMap = useMemo(
    () => new Map(masters.hotels.map((h) => [h.id, h])),
    [masters.hotels],
  );
  const actMap = useMemo(
    () => new Map(masters.activities.map((a) => [a.id, a])),
    [masters.activities],
  );

  function priceFor(
    selection: Record<string, { hotelId: string | null; activityIds: string[] }>,
    p: { adults: number; children: number },
  ) {
    const rooms = Math.max(1, Math.ceil((p.adults + p.children) / 2));
    let cost = 0;
    for (const d of itinerary.days) {
      const s = selection[d.id];
      if (s?.hotelId && hotelMap.has(s.hotelId)) {
        cost += hotelMap.get(s.hotelId)!.contractedRate * rooms;
      }
      for (const aid of s?.activityIds ?? []) {
        const a = actMap.get(aid);
        if (a) cost += a.priceAdult * p.adults + a.priceChild * p.children;
      }
    }
    const markup = (cost * masters.markupPercent) / 100;
    const base = (cost + markup) * masters.multiplier;
    const tax = (base * masters.gstRate) / 100;
    return Math.round(base + tax);
  }

  const baseline = useMemo(
    () =>
      priceFor(
        Object.fromEntries(
          itinerary.days.map((d) => [
            d.id,
            { hotelId: d.hotelId, activityIds: d.activityIds },
          ]),
        ),
        { adults: lead.adults, children: lead.children },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const current = priceFor(sel, pax);
  const delta = current - baseline;

  const dirty =
    delta !== 0 ||
    note.trim() !== "" ||
    pax.adults !== lead.adults ||
    pax.children !== lead.children;

  function buildPayload() {
    const changes: {
      changeType: string;
      details: Record<string, unknown>;
      priceDelta: number;
    }[] = [];

    for (const d of itinerary.days) {
      const s = sel[d.id];
      if (s.hotelId !== d.hotelId) {
        changes.push({
          changeType: "swap_hotel",
          details: {
            day: d.dayNumber,
            from: d.hotelId ? hotelMap.get(d.hotelId)?.name : "None",
            to: s.hotelId ? hotelMap.get(s.hotelId)?.name : "None",
          },
          priceDelta: 0,
        });
      }
      const added = s.activityIds.filter((x) => !d.activityIds.includes(x));
      const removed = d.activityIds.filter((x) => !s.activityIds.includes(x));
      if (added.length || removed.length) {
        changes.push({
          changeType: "modify_activities",
          details: {
            day: d.dayNumber,
            added: added.map((x) => actMap.get(x)?.name),
            removed: removed.map((x) => actMap.get(x)?.name),
          },
          priceDelta: 0,
        });
      }
    }
    if (pax.adults !== lead.adults || pax.children !== lead.children) {
      changes.push({
        changeType: "adjust_pax",
        details: { adults: pax.adults, children: pax.children },
        priceDelta: 0,
      });
    }
    if (note.trim()) {
      changes.push({
        changeType: "note",
        details: { text: note.trim() },
        priceDelta: 0,
      });
    }
    if (changes.length) {
      changes[0].priceDelta = delta;
    }
    return JSON.stringify(changes);
  }

  function onSubmitChanges() {
    if (!submitChanges || !dirty) return;
    startTransition(async () => {
      await submitChanges(token, itinerary.id, buildPayload());
      setSubmitted(true);
    });
  }

  function onApprove() {
    if (!approve) return;
    startTransition(async () => {
      await approve(token, itinerary.id);
      setApproving(false);
    });
  }

  function onAuthorizeAndSign() {
    if (!authorizeAndSign) return;
    setSigning({ stage: "preparing" });
    startTransition(async () => {
      const res = await authorizeAndSign(token, itinerary.id);
      if (res.ok) {
        setSigning({
          stage: "ready",
          url: res.signingUrl,
          envelopeId: res.envelopeId,
        });
      } else {
        setSigning({
          stage: "error",
          message: res.message,
          consentUrl:
            res.reason === "consent_required" ? res.consentUrl : undefined,
        });
      }
    });
  }

  const heroDest = itinerary.days[0]?.destinationId
    ? destinationCovers[itinerary.days[0].destinationId!]
    : undefined;
  const heroCover = cover(
    heroDest?.name || itinerary.title || "trip",
    heroDest?.coverUrl,
  );
  // Hero media — prefer the destination's DB coverUrl when present, else
  // fall back to a curated Unsplash photo. Some destinations also carry a
  // looping background video (Bali ships drone footage), in which case
  // the hero renders a <video> using the image as poster.
  const heroStock = heroStockImage(heroDest?.name ?? itinerary.title ?? null);
  const heroImageSrc = heroDest?.coverUrl || heroStock.url;
  const heroVideoSrc = heroStock.videoUrl ?? null;
  const heroImageCredit = heroDest?.coverUrl ? null : heroStock.credit;

  const consultantInitials =
    consultant?.name
      ?.split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() ?? "RL";

  // Derived: unique destinations across days
  const destSet = new Set<string>();
  for (const d of itinerary.days)
    if (d.destinationName) destSet.add(d.destinationName);
  const destinations = Array.from(destSet);

  // Build a list of distinct hotels for the inclusions strip
  const stays = Array.from(
    new Set(
      itinerary.days
        .map((d) => d.hotelId && hotelMap.get(d.hotelId)?.name)
        .filter(Boolean),
    ),
  );

  // ────────────────────  REDESIGN R1 — DERIVED STATE  ────────────────────
  // Mini day strip data for the TripOverview dashboard
  const overviewDays = itinerary.days.map((d) => {
    let dateLabel: string | null = null;
    if (booking?.departureDate) {
      const dep = new Date(booking?.departureDate);
      dep.setDate(dep.getDate() + (d.dayNumber - 1));
      dateLabel = dep.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
      });
    }
    return {
      dayNumber: d.dayNumber,
      dayTitle: d.dayTitle,
      destinationName: d.destinationName ?? null,
      pacingTag: d.pacingTag ?? null,
      dateLabel,
    };
  });
  const totalDiningPicks = itinerary.days.reduce(
    (n, d) => n + (d.restaurantSuggestions?.length ?? 0),
    0,
  );
  const sigCount = itinerary.signatureMoments?.length ?? 0;
  const stayCount = (() => {
    let last: string | null | undefined = undefined;
    let n = 0;
    for (const d of itinerary.days) {
      const h = d.hotelId ?? null;
      if (h && h !== last) {
        n += 1;
        last = h;
      } else if (!h) {
        last = null;
      }
    }
    return Math.max(1, n);
  })();
  // Compact date label for the sticky header ("21 Jun → 27 Jun")
  const headerDateLabel = (() => {
    if (!booking?.departureDate) {
      return `${itinerary.days.length} day${itinerary.days.length === 1 ? "" : "s"}`;
    }
    const dep = new Date(booking?.departureDate);
    const end = new Date(dep);
    end.setDate(end.getDate() + Math.max(0, itinerary.days.length - 1));
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
    return `${fmt(dep)} → ${fmt(end)} ${end.getFullYear()}`;
  })();
  // Status pill state for sticky header
  const headerStatus: "draft" | "awaiting" | "signed" | "departed" = approved
    ? daysUntilDeparture !== null && daysUntilDeparture <= 0
      ? "departed"
      : "signed"
    : "awaiting";
  // Primary CTA shown in sticky header (links to authorise/sign zone or
  // signed PDF when already done)
  const headerCta = approved
    ? signedPdfUrl
      ? { label: "Download agreement", href: signedPdfUrl }
      : undefined
    : { label: "Approve & Sign", href: "#approve" };
  // Pillar definitions for the sticky nav
  // "Refine" only appears before approval — once the client has signed,
  // the change-request flow is closed and the curator handles everything.
  const pillars: Pillar[] = [
    { id: "journey", label: "Journey", icon: "🌅" },
    { id: "stays-pillar", label: "Stays", icon: "🏡" },
    { id: "experiences-pillar", label: "Experiences", icon: "✨" },
    { id: "practical", label: "Practical", icon: "🛫" },
    ...(!approved
      ? [{ id: "refine", label: "Refine", icon: "✏️" } as Pillar]
      : []),
    { id: "documents", label: "Documents", icon: "📄" },
  ];

  return (
    <div className="relative">
      {/* ────────────────────  STICKY TRIP HEADER (R1)  ──────────────────── */}
      <StickyTripHeader
        brand="WayFind"
        title={itinerary.title || "Your Journey"}
        dateLabel={headerDateLabel}
        status={headerStatus}
        primaryCta={headerCta}
      />

      {/* ──────────  HERO  ── photo / video first  ────────── */}
      <section className="relative">
        <div className="relative h-[82vh] min-h-[600px] w-full overflow-hidden bg-sidebar text-white">
          {/* Background media — looping silent video when the destination
              has one, otherwise a parallax image. The image acts as the
              <video> poster so something paints immediately while the
              video downloads (it can be 30MB+ at 4K). */}
          {heroVideoSrc ? (
            <video
              src={heroVideoSrc}
              poster={heroImageSrc}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <ParallaxImage
              src={heroImageSrc}
              className="absolute inset-0"
              speed={0.18}
            />
          )}

          {/* Dark gradient for headline legibility */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(20,17,15,0.35) 0%, rgba(20,17,15,0.10) 30%, rgba(20,17,15,0.90) 100%)",
            }}
          />

          {/* Top bar */}
          <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 lg:px-12">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand font-display text-sm font-bold">
                W
              </div>
              <div className="font-display text-base font-semibold tracking-wide">
                WayFind Trips
              </div>
            </div>
            <div className="hidden text-[10px] uppercase tracking-[0.36em] text-white/45 sm:block">
              Private · Confidential
            </div>
          </div>

          {/* Headline block — lead name back as the primary identity,
              trip title as the italic secondary line. */}
          <div className="relative z-10 mx-auto flex h-[calc(82vh-100px)] min-h-[500px] w-full max-w-6xl flex-col justify-end px-6 pb-20 lg:px-12 lg:pb-24">
            <Reveal delay={150}>
              <div className="mb-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.46em] text-white/70">
                <span className="h-px w-8 bg-white/40" />
                Privately curated for
              </div>
            </Reveal>
            <Reveal delay={300}>
              <h1 className="font-display text-5xl font-semibold leading-[0.98] sm:text-6xl lg:text-7xl">
                {lead.name}
              </h1>
            </Reveal>
            <Reveal delay={500}>
              <p className="mt-5 max-w-3xl font-display text-xl italic leading-snug text-white/90 sm:text-2xl">
                {itinerary.title}
              </p>
            </Reveal>
            {itinerary.subtitle && (
              <Reveal delay={650}>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
                  {itinerary.subtitle}
                </p>
              </Reveal>
            )}
            <Reveal delay={800}>
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-[0.28em] text-white/70">
                {destinations.slice(0, 3).map((d, i) => (
                  <span key={d} className="flex items-center gap-2">
                    {i > 0 && <span className="h-px w-3 bg-white/30" />}
                    {d}
                  </span>
                ))}
                <span className="h-px w-3 bg-white/30" />
                <span>{itinerary.days.length} days</span>
                <span className="h-px w-3 bg-white/30" />
                <span>
                  {lead.adults} adult{lead.adults === 1 ? "" : "s"}
                  {lead.children ? `, ${lead.children} children` : ""}
                </span>
              </div>
            </Reveal>
          </div>

          {/* Photo credit (only when using a stock image, not a video) */}
          {heroImageCredit && !heroVideoSrc && (
            <div className="absolute bottom-2 right-3 z-10 text-[9px] text-white/40">
              {heroImageCredit}
            </div>
          )}
        </div>

        {/* Editorial summary band — quieter than the four-plate strip */}
        <div className="relative border-b border-line bg-background">
          <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-12 gap-y-3 px-6 py-7 lg:px-12">
            <div>
              <div className="text-[10px] uppercase tracking-[0.32em] text-muted">
                Investment
              </div>
              <div
                className="mt-1 font-display text-3xl font-semibold"
                style={{
                  background:
                    "linear-gradient(90deg, var(--brand) 0%, var(--gold) 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                <CountUp
                  value={quotationTotal}
                  format={(n) =>
                    "₹" + Math.round(n).toLocaleString("en-IN")
                  }
                />
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                approx {usd(quotationTotal)} · all-inclusive
              </div>
            </div>
            <span className="hidden h-12 w-px bg-line md:block" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.32em] text-muted">
                Curator
              </div>
              <div className="mt-1 font-display text-lg font-semibold text-foreground">
                {consultant?.name ?? "WayFind"}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Your dedicated travel architect
              </div>
            </div>
            <span className="hidden h-12 w-px bg-line md:block" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.32em] text-muted">
                Version
              </div>
              <div className="mt-1 font-display text-lg font-semibold text-foreground">
                v{itinerary.version}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                {approved ? "Confirmed" : itinerary.status.replace(/_/g, " ")}
              </div>
            </div>
            <span className="hidden h-12 w-px bg-line md:block" />
            <div className="ml-auto">
              <div className="text-[10px] uppercase tracking-[0.32em] text-muted">
                Status
              </div>
              <div
                className={`mt-1 font-display text-lg font-semibold ${
                  approved ? "text-green-700" : "text-brand"
                }`}
              >
                {approved ? "Trip Confirmed" : "Awaiting your review"}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                {approved ? "Operations engaged" : "Reply when ready"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────  BODY  ──────────────────── */}
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-12">
        {/* Your Story — AI-generated editorial intro */}
        {itinerary.narrative && (
          <section className="mb-14 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
                Your Story
              </div>
              <div className="space-y-2 font-display text-sm leading-relaxed text-foreground sm:text-sm">
                {itinerary.narrative.split(/\n\n+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>
            <div className="hidden text-[10px] uppercase tracking-[0.32em] text-muted lg:block">
              — {consultant?.name ?? "Your curator"}
            </div>
          </section>
        )}

        {approved && (
          <SealedBanner
            clientName={lead.name}
            consultant={consultant}
            signedPdfUrl={signedPdfUrl}
          />
        )}

        {booking && submitNps && booking.npsRating === null && (
          <NpsBlock
            token={token}
            bookingId={booking.id}
            action={submitNps}
            clientName={lead.name}
          />
        )}
        {booking?.npsRating !== null && booking?.npsRating !== undefined && (
          <div className="mb-10 rounded-2xl border border-line bg-surface px-6 py-5 text-sm text-muted">
            Thank you for sharing your feedback —{" "}
            <span className="font-semibold text-brand">
              {booking.npsRating}/10
            </span>{" "}
            recorded. Mr/Ms {lead.name.split(" ")[0]}, it has been our absolute
            privilege.
          </div>
        )}

        {/* ─────────  R1 — PILLAR NAV (replaces magazine tabs)  ───────── */}
        <PillarNav pillars={pillars} offsetTop={56} />

        {/* ─────────  R1 — TRIP OVERVIEW DASHBOARD  ─────────
            The day strip itself moved next to the slider (see Journey
            pillar below) so it can be interactive. */}
        <TripOverview
          counts={{
            signatureMoments: sigCount,
            diningPicks: totalDiningPicks,
            stays: stayCount,
          }}
          narrative={itinerary.narrative ?? null}
        />

        {/* ─────────  PILLAR 1 · JOURNEY  ───────── */}
        <section id="journey">
        {true && (
          <>
            {/* INCLUSIONS STRIP */}
            <section className="mb-12">
              <Eyebrow>What we have arranged</Eyebrow>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {stays.length > 0 && (
                  <Inclusion
                    icon={<HotelIcon className="h-4 w-4" />}
                    title="Curated stays"
                    desc={stays.join(" · ")}
                  />
                )}
                <Inclusion
                  icon={<Plane className="h-4 w-4" />}
                  title="Private transfers"
                  desc="SUV airport transfers and chauffeured ground movement throughout."
                />
                <Inclusion
                  icon={<Sparkles className="h-4 w-4" />}
                  title="Signature experiences"
                  desc="Hand-picked activities woven into the rhythm of each day."
                />
                <Inclusion
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  title="Daily breakfast"
                  desc="Long breakfasts served in your villa or by the pool, on your schedule."
                />
                <Inclusion
                  icon={<MessageCircle className="h-4 w-4" />}
                  title="24/7 concierge"
                  desc={`${consultant?.name ?? "Your curator"} is on call from the moment you depart until you return home.`}
                />
                <Inclusion
                  icon={<MapPin className="h-4 w-4" />}
                  title="Local fixers"
                  desc="On-ground partners for restaurant reservations, last-minute bookings, anything you need."
                />
              </div>
            </section>

            {/* DAY-BY-DAY SLIDER — replaces the old vertical stay-spread
                layout. The pillar nav routes "Stays" to the consolidated
                cards at #stays-pillar; this is the storytelling view, one
                card per day with smooth scroll, nav buttons, progress bar
                and dot indicators. */}
            <JourneySlider
              token={token}
              days={itinerary.days}
              hotelMap={hotelMap}
              actMap={actMap}
              destinationCovers={destinationCovers}
              forecastByDay={forecastByDay}
              departureDate={booking?.departureDate ?? null}
              refineSuggestion={refineSuggestion}
            />

            {/* R2 — relocated to pillar components below:
                  • Getting there  → PracticalPillar
                  • Signature moments / Alternates → ExperiencesPillar
                  • Before you fly → PracticalPillar
                Keeping Investment + Authorise & Sign in the Journey pillar
                because they're trip-decisional and naturally close the
                story view. */}

            {/* INVESTMENT */}
            <section className="mt-16">
              <Eyebrow>Investment summary</Eyebrow>
              <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="relative bg-sidebar p-8 text-white" style={heroCover.style}>
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(20,17,15,0.85), rgba(20,17,15,0.55))",
                    }}
                  />
                  <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-white/65">
                        Total
                      </div>
                      <div className="mt-2 font-display text-5xl font-semibold leading-none">
                        <CountUp
                          value={quotationTotal}
                          durationMs={1600}
                          format={(n) =>
                            "₹" + Math.round(n).toLocaleString("en-IN")
                          }
                        />
                      </div>
                      <div className="mt-2 text-sm text-white/65">
                        approx {usd(quotationTotal)} · all-inclusive
                      </div>
                    </div>
                    <ul className="space-y-1.5 text-sm text-white/85">
                      <li className="flex justify-between border-b border-white/10 pb-1.5">
                        <span>On confirmation</span>
                        <span>{inr(quotationTotal * 0.25)}</span>
                      </li>
                      <li className="flex justify-between border-b border-white/10 pb-1.5">
                        <span>30 days prior</span>
                        <span>{inr(quotationTotal * 0.5)}</span>
                      </li>
                      <li className="flex justify-between">
                        <span>Before departure</span>
                        <span>{inr(quotationTotal * 0.25)}</span>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-3">
                  {[
                    "Includes accommodation, transfers, listed experiences, daily breakfast",
                    "Excludes international flights, personal expenses, gratuities",
                    "All prices in INR · USD shown at indicative rate",
                  ].map((t) => (
                    <div
                      key={t}
                      className="bg-surface px-5 py-4 text-xs text-muted"
                    >
                      {t}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* AUTHORISE & SIGN — DocuSign-backed signing ceremony */}
            {!approved && (approve || authorizeAndSign) && (
              <section id="approve" className="mt-16 scroll-mt-32">
                <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                  <div className="border-b border-line bg-background/60 px-8 py-5">
                    <Eyebrow>Authorise &amp; Sign</Eyebrow>
                  </div>
                  <div className="px-8 py-8">
                    <p className="max-w-3xl font-display text-2xl leading-snug text-foreground">
                      &ldquo;I authorise the proceedings of this journey, at
                      the quoted investment of {inr(quotationTotal)}, and sign
                      below to confirm.&rdquo;
                    </p>
                    <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                          Signed by
                        </div>
                        <div className="mt-2 font-display text-xl text-foreground">
                          {lead.name}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                          Date
                        </div>
                        <div className="mt-2 font-display text-xl text-foreground">
                          {new Date().toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Primary CTA: Authorize & Sign (DocuSign).
                        Falls back to the legacy approve() if DocuSign isn't
                        wired up. */}
                    {signing.stage === "idle" && (
                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        {authorizeAndSign && (
                          <button
                            onClick={onAuthorizeAndSign}
                            disabled={pending}
                            className="inline-flex items-center gap-2 rounded-full bg-foreground px-8 py-3 text-sm font-semibold text-background transition-colors hover:bg-brand disabled:opacity-60"
                          >
                            Authorise &amp; Sign →
                          </button>
                        )}
                        {!authorizeAndSign && approve && (
                          <button
                            onClick={() => setApproving(true)}
                            className="inline-flex items-center gap-2 rounded-full bg-foreground px-8 py-3 text-sm font-semibold text-background transition-colors hover:bg-brand"
                          >
                            Authorise the journey →
                          </button>
                        )}
                        <span className="text-xs text-muted">
                          Signed digitally via DocuSign. We email you a
                          countersigned copy when you finish.
                        </span>
                      </div>
                    )}

                    {signing.stage === "preparing" && (
                      <div className="mt-8 rounded-xl border border-line bg-background/40 p-5 text-sm text-muted">
                        Preparing your signing envelope and rendering your
                        itinerary PDF…
                      </div>
                    )}

                    {signing.stage === "ready" && (
                      <div className="mt-8 overflow-hidden rounded-xl border border-line bg-background/40">
                        <div className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-muted">
                          <span>Sign below to confirm your journey</span>
                          <a
                            href={signing.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-line px-3 py-1 text-[11px] font-medium text-foreground hover:bg-surface"
                          >
                            Open in new tab
                          </a>
                        </div>
                        <iframe
                          src={signing.url}
                          title="DocuSign — Authorise & Sign"
                          className="block h-[720px] w-full border-0"
                        />
                      </div>
                    )}

                    {signing.stage === "error" && (
                      <div className="mt-8 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                        <p className="font-medium">
                          We couldn&rsquo;t start the signing flow.
                        </p>
                        <p className="mt-1">{signing.message}</p>
                        {signing.consentUrl && (
                          <p className="mt-2 text-xs">
                            DocuSign admin only:{" "}
                            <a
                              href={signing.consentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              grant impersonation consent here
                            </a>
                            , then retry.
                          </p>
                        )}
                        <button
                          onClick={() => setSigning({ stage: "idle" })}
                          className="mt-3 rounded-full border border-rose-300 bg-white px-4 py-1.5 text-xs font-medium text-rose-700"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {/* Legacy "two-step approve" path — only shown when the
                        curator hasn't wired DocuSign at all. */}
                    {approving && !authorizeAndSign && (
                      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
                        <p className="text-sm text-amber-800">
                          Please confirm. Once authorised, your concierge team
                          will begin booking confirmations immediately.
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={onApprove}
                            disabled={pending}
                            className="rounded-full bg-foreground px-6 py-2 text-sm font-semibold text-background hover:bg-brand disabled:opacity-50"
                          >
                            {pending ? "Sealing…" : "Yes, authorise"}
                          </button>
                          <button
                            onClick={() => setApproving(false)}
                            className="rounded-full border border-line px-6 py-2 text-sm font-medium"
                          >
                            Not yet
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        </section>
        {/* ───── /PILLAR 1 · JOURNEY ───── */}

        {/* ─────────  PILLAR 2 · STAYS  ───────── */}
        <section id="stays-pillar" className="mt-14 scroll-mt-32">
          <StaysPillar
            days={itinerary.days.map((d) => ({
              id: d.id,
              dayNumber: d.dayNumber,
              hotelId: d.hotelId,
              destinationId: d.destinationId,
              destinationName: d.destinationName,
            }))}
            hotelMap={hotelMap}
            destinationCovers={destinationCovers}
          />
        </section>

        {/* ─────────  PILLAR 3 · EXPERIENCES  ───────── */}
        <section id="experiences-pillar" className="mt-14 scroll-mt-32">
          <ExperiencesPillar
            token={token}
            signatureMoments={itinerary.signatureMoments ?? []}
            alternates={itinerary.alternates ?? []}
            dining={itinerary.days.map((d) => ({
              dayNumber: d.dayNumber,
              destinationName: d.destinationName,
              restaurants: d.restaurantSuggestions ?? [],
              externals: d.externalSuggestions ?? [],
            }))}
            refineSuggestion={refineSuggestion}
          />
        </section>

        {/* ─────────  PILLAR 4 · PRACTICAL  ───────── */}
        <section id="practical" className="mt-14 scroll-mt-32">
          <PracticalPillar
            token={token}
            flightSuggestions={itinerary.flightSuggestions ?? []}
            preDepartureChecklist={itinerary.preDepartureChecklist ?? []}
            destinationNotes={destinationNotes}
            supplierBookings={supplierBookings ?? []}
            daysUntilDeparture={daysUntilDeparture}
            refineSuggestion={refineSuggestion}
          />

          {/* Legacy brief content (travellers + departure window header)
              kept for now; R3 will fold this into the pillar header. */}
          <div className="mt-12">
            <BriefTab
              clientFirstName={lead.name.split(/\s+/)[0]}
              daysUntilDeparture={daysUntilDeparture}
              booking={booking ?? null}
              travellers={travellers}
              supplierBookings={supplierBookings}
              destinationNotes={[]}
              consultant={consultant}
            />
          </div>
        </section>

        {/* ─────────  REFINE — distinct band so it cannot be missed  ───────── */}
        {!approved && (
          <section
            id="refine"
            className="relative mt-20 -mx-4 scroll-mt-32 border-y border-brand/20 bg-gradient-to-br from-brand/[0.04] via-brand-tint/30 to-amber-50/40 px-4 py-14 sm:-mx-6 sm:px-6 lg:-mx-12 lg:px-12"
          >
            <div className="mx-auto max-w-6xl">
              <header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-3xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
                    ✏️ Your move
                  </div>
                  <h2 className="mt-3 font-display text-3xl font-semibold text-foreground sm:text-4xl">
                    Want to refine this trip?
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/75">
                    Swap a hotel, change the pax mix, tweak any day&rsquo;s
                    activities, or leave a free-text note for{" "}
                    {consultant?.name ?? "your curator"}. We&rsquo;ll reply
                    within a few hours with the revised itinerary — no
                    pressure to approve until it&rsquo;s exactly right.
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl border border-brand/15 bg-white/90 px-5 py-4 shadow-[0_4px_18px_-8px_rgba(200,16,46,0.15)] lg:max-w-xs lg:text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
                    Quick alternative
                  </div>
                  <div className="mt-2 text-sm font-medium text-foreground">
                    Just message the concierge
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Bottom-right of your screen — usually replies within
                    2–3 hours.
                  </p>
                </div>
              </header>
              <div className="rounded-2xl border border-line bg-background/80 p-6 shadow-[0_1px_3px_rgba(26,23,20,0.04)] backdrop-blur-sm sm:p-8">
                <RefinementsTab
                  approved={approved}
                  current={current}
                  delta={delta}
                  pax={pax}
                  setPax={setPax}
                  note={note}
                  setNote={setNote}
                  sel={sel}
                  setSel={setSel}
                  days={itinerary.days}
                  masters={masters}
                  hotelMap={hotelMap}
                  dirty={dirty}
                  pending={pending}
                  submitted={submitted}
                  onSubmit={onSubmitChanges}
                />
              </div>
            </div>
          </section>
        )}

        {/* ─────────  PILLAR 5 · DOCUMENTS  ───────── */}
        <section id="documents" className="mt-14 scroll-mt-32">
          <DocumentsTab
            token={token}
            itineraryId={itinerary.id}
            documents={documents}
            uploadDoc={uploadDoc}
          />
        </section>
      </div>

      {/* ───────  R1 — FLOATING CONCIERGE (replaces tab + old widget)  ─────── */}
      <FloatingConcierge
        curatorName={consultant?.name ?? "Your curator"}
        curatorInitials={consultantInitials}
        messages={messages.map((m) => ({
          id: m.id,
          sender: m.sender as "staff" | "client" | "curator",
          body: m.body,
          at: m.at,
        }))}
        onSend={
          sendMessage
            ? async (body: string) => {
                const fd = new FormData();
                fd.append("body", body);
                await sendMessage(token, fd);
              }
            : undefined
        }
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
      <span>{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function Plate({
  label,
  primary,
  secondary,
  accent,
  tone,
}: {
  label: string;
  primary: string;
  secondary?: string;
  accent?: boolean;
  tone?: "success" | "default";
}) {
  return (
    <div
      className={`bg-surface px-6 py-5 ${tone === "success" ? "bg-green-50" : ""}`}
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
        {label}
      </div>
      <div
        className={`mt-1 font-display text-xl font-semibold ${
          accent ? "text-brand" : "text-foreground"
        }`}
      >
        {primary}
      </div>
      {secondary && (
        <div className="mt-0.5 text-xs text-muted">{secondary}</div>
      )}
    </div>
  );
}

function Inclusion({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-brand">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{title}</div>
        <div className="mt-0.5 text-xs text-muted">{desc}</div>
      </div>
    </div>
  );
}

function StaySpread({
  index,
  stay,
  actMap,
  destinationCovers,
  forecastByDay,
  token,
  refineSuggestion,
}: {
  index: number;
  stay: {
    hotel: Hotel | null;
    days: Day[];
    destinationName: string;
    destinationId: string | null;
  };
  actMap: Map<string, Activity>;
  destinationCovers: Record<string, { name: string; coverUrl: string | null }>;
  forecastByDay?: Record<number, DailyForecast | undefined>;
  token: string;
  refineSuggestion?: Props["refineSuggestion"];
}) {
  const hotelImages = parseImages(stay.hotel?.imageUrls);
  const destCover = destinationCovers[stay.destinationId ?? ""]?.coverUrl;
  const heroImages =
    hotelImages.length > 0
      ? hotelImages
      : destCover
        ? [destCover]
        : [];
  const nights = stay.days.length;
  const title = stay.hotel?.name ?? "In transit";

  return (
    <article className="rl-fade-up overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="relative h-[460px] w-full group">
        {heroImages.length > 0 ? (
          <CinematicGallery
            images={heroImages}
            alt={title}
            rounded=""
            className="h-[460px]"
            autoMs={8000}
            showControls={heroImages.length > 1}
          />
        ) : (
          <div
            className="h-full w-full"
            style={cover(stay.destinationName || `stay-${index}`).style}
          />
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-8 text-white">
          <div className="text-[10px] font-semibold uppercase tracking-[0.36em] text-white/75">
            Stay {String(index).padStart(2, "0")} ·{" "}
            {nights} night{nights === 1 ? "" : "s"}
            {stay.destinationName ? ` · ${stay.destinationName}` : ""}
          </div>
          <div className="mt-1 max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
            {title}
          </div>
          {stay.hotel?.starRating ? (
            <div className="mt-2 text-sm text-white/70">
              {"★".repeat(stay.hotel.starRating)} · included
            </div>
          ) : null}
        </div>
      </div>

      {/* Stay body */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5 border-line bg-background/30 p-7 lg:border-r">
          {stay.hotel ? (
            <>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                  About the stay
                </div>
                {hotelImages.length > 0 && (
                  <div className="mt-3">
                    <ThumbnailStrip
                      images={hotelImages}
                      alt={stay.hotel.name}
                    />
                  </div>
                )}
                {stay.hotel.amenities && (
                  <p className="mt-4 text-sm leading-relaxed text-foreground">
                    {stay.hotel.amenities}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              In-transit segment — moving between stays.
            </div>
          )}
        </div>

        {/* Days within the stay */}
        <div className="space-y-5 p-7">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
            Day by day
          </div>
          {stay.days.map((d) => {
            const dayActs = d.activityIds
              .map((aid) => actMap.get(aid))
              .filter(Boolean) as Activity[];
            return (
              <div key={d.id} className="border-b border-line pb-5 last:border-b-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brand">
                  Day {String(d.dayNumber).padStart(2, "0")}
                </div>
                {d.dayTitle && (
                  <div className="mt-1 font-display text-xl font-semibold text-foreground">
                    {d.dayTitle}
                  </div>
                )}
                {forecastByDay?.[d.dayNumber] && (
                  <div className="mt-3">
                    <WeatherStrip forecast={forecastByDay[d.dayNumber]!} />
                  </div>
                )}
                <ul className="mt-3 space-y-3 text-sm leading-relaxed text-foreground">
                  {d.morning && (
                    <SlotLine
                      icon={<Sun className="h-3.5 w-3.5" />}
                      text={d.morning}
                    />
                  )}
                  {d.afternoon && (
                    <SlotLine
                      icon={<Sunset className="h-3.5 w-3.5" />}
                      text={d.afternoon}
                    />
                  )}
                  {d.evening && (
                    <SlotLine
                      icon={<Moon className="h-3.5 w-3.5" />}
                      text={d.evening}
                    />
                  )}
                </ul>
                {dayActs.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
                      <Sparkles className="h-3 w-3" />
                      Experiences
                    </div>
                    <div className="space-y-2">
                      {dayActs.map((a) => (
                        <ActivityCard key={a.id} activity={a} />
                      ))}
                    </div>
                  </div>
                )}
                {d.restaurantSuggestions && d.restaurantSuggestions.length > 0 && (
                  <div className="mt-4 rounded-xl border border-dashed border-line bg-background/40 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                        Curator&rsquo;s table — restaurants we recommend
                      </div>
                      {refineSuggestion && (
                        <AiSuggestButton
                          token={token}
                          section="restaurants"
                          dayNumber={d.dayNumber}
                          action={refineSuggestion}
                          label="Refine with AI"
                        />
                      )}
                    </div>
                    <ul className="space-y-2">
                      {d.restaurantSuggestions.map((r, i) => (
                        <li key={i} className="text-xs text-foreground">
                          <span className="font-semibold">{r.name}</span>
                          <span className="text-muted">
                            {" "}
                            · {r.cuisine}
                            {r.subArea ? ` · ${r.subArea}` : ""}
                          </span>
                          <div className="mt-0.5 italic text-muted">{r.why}</div>
                          {r.reservationNote && (
                            <div className="mt-0.5 text-[10px] uppercase tracking-wider text-muted">
                              {r.reservationNote}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {d.externalSuggestions && d.externalSuggestions.length > 0 && (
                  <div className="mt-3 rounded-xl border border-dashed border-line bg-background/40 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                        Bespoke add-ons — happy to arrange on request
                      </div>
                      {refineSuggestion && (
                        <AiSuggestButton
                          token={token}
                          section="externals"
                          dayNumber={d.dayNumber}
                          action={refineSuggestion}
                          label="Refine with AI"
                        />
                      )}
                    </div>
                    <ul className="space-y-1.5">
                      {d.externalSuggestions.map((e, i) => (
                        <li key={i} className="text-xs text-foreground">
                          <span className="font-semibold capitalize">
                            {e.type.replace(/_/g, " ")}
                          </span>
                          {e.name ? <span className="text-muted"> · {e.name}</span> : null}
                          <div className="mt-0.5 italic text-muted">{e.why}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {d.meals && (
                  <div className="mt-3 text-xs text-muted">
                    Meals: {d.meals}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

function DaySpread({
  day,
  hotel,
  activities,
  cover: coverInfo,
  forecast,
}: {
  index: number;
  day: Day;
  hotel: Hotel | null;
  activities: Activity[];
  cover?: { name: string; coverUrl: string | null };
  forecast?: DailyForecast | undefined;
}) {
  const hotelImages = parseImages(hotel?.imageUrls);
  const heroImages =
    hotelImages.length > 0
      ? hotelImages
      : coverInfo?.coverUrl
        ? [coverInfo.coverUrl]
        : [];
  const heading = day.dayTitle || day.destinationName || "Your day";

  return (
    <article className="rl-fade-up overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="group relative h-[420px] w-full">
        {heroImages.length > 0 ? (
          <CinematicGallery
            images={heroImages}
            alt={heading}
            rounded=""
            className="h-[420px]"
            autoMs={7500}
            showControls={hotelImages.length > 1}
          />
        ) : (
          <div
            className="h-full w-full"
            style={cover(day.destinationName || `day-${day.dayNumber}`).style}
          />
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-8 text-white">
          <div className="text-[10px] font-semibold uppercase tracking-[0.36em] text-white/75">
            Day {String(day.dayNumber).padStart(2, "0")}
            {day.destinationName ? ` · ${day.destinationName}` : ""}
          </div>
          <div className="mt-1 max-w-xl font-display text-4xl font-semibold leading-tight">
            {heading}
          </div>
        </div>
      </div>

      {forecast && (
        <div className="border-b border-line bg-background/50 px-7 py-4">
          <WeatherStrip forecast={forecast} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1.05fr_1fr]">
        {/* Stay + Activities column */}
        <div className="space-y-6 border-line bg-background/30 p-7 lg:border-r">
          {hotel ? (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                Where you stay
              </div>
              <div className="mt-1 font-display text-2xl font-semibold text-foreground">
                {hotel.name}
              </div>
              <div className="mt-1 text-xs text-muted">
                {"★".repeat(hotel.starRating)} · included for the night
              </div>
              {hotelImages.length > 0 && (
                <div className="mt-3">
                  <ThumbnailStrip images={hotelImages} alt={hotel.name} />
                </div>
              )}
              {hotel.amenities && (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {hotel.amenities.length > 200
                    ? hotel.amenities.slice(0, 200) + "…"
                    : hotel.amenities}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              In-transit day — no overnight stay.
            </div>
          )}

          {activities.length > 0 && (
            <div>
              <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
                <Sparkles className="h-3 w-3" /> Signature experiences
              </div>
              <div className="grid grid-cols-1 gap-3">
                {activities.map((a) => (
                  <ActivityCard key={a.id} activity={a} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* The day's narrative column */}
        <div className="p-7">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
            The day
          </div>
          <ul className="mt-3 space-y-4 text-sm leading-relaxed text-foreground">
            {day.morning && (
              <SlotLine icon={<Sun className="h-3.5 w-3.5" />} text={day.morning} />
            )}
            {day.afternoon && (
              <SlotLine
                icon={<Sunset className="h-3.5 w-3.5" />}
                text={day.afternoon}
              />
            )}
            {day.evening && (
              <SlotLine icon={<Moon className="h-3.5 w-3.5" />} text={day.evening} />
            )}
            {!day.morning && !day.afternoon && !day.evening && (
              <li className="text-muted">
                Your day is open — your concierge is happy to plan whatever
                you wish.
              </li>
            )}
          </ul>
          {day.meals && (
            <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
              Meals: {day.meals}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function ActivityCard({ activity }: { activity: Activity }) {
  const images = parseImages(activity.imageUrls);
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-stretch gap-3">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden">
          {images[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={images[0]}
              alt={activity.name}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center pr-3 py-2">
          <div className="text-sm font-medium leading-snug text-foreground">
            {activity.name}
          </div>
          {activity.duration && (
            <div className="text-[11px] text-muted">{activity.duration}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function SlotLine({
  icon,
  text,
}: {
  icon: React.ReactNode;
  text: string;
}) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
        {icon}
      </span>
      <span>{text}</span>
    </li>
  );
}

function SealedBanner({
  clientName,
  consultant,
  signedPdfUrl,
}: {
  clientName: string;
  consultant: Consultant;
  signedPdfUrl?: string | null;
}) {
  return (
    <div className="mb-12 overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="bg-foreground px-8 py-7 text-background">
        <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-background/65">
          Sealed & confirmed
        </div>
        <div className="mt-2 font-display text-3xl font-semibold">
          Your journey is on its way, {clientName.split(" ")[0]}.
        </div>
        <p className="mt-2 max-w-xl text-sm text-background/70">
          {consultant?.name ?? "Your curator"} and the operations team will
          handle every confirmation, voucher and last detail from here.
          You&apos;ll receive nothing but updates.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {signedPdfUrl && (
            <a
              href={signedPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-background px-5 py-2 text-sm font-medium text-foreground hover:bg-background/90"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M8 1.5v9m0 0L4.5 7m3.5 3.5L11.5 7M2 13.5h12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Download signed agreement
            </a>
          )}

          {/* TripAdvisor — opens the WayFind Trips review form in a new tab.
              Visible to every signed client; the request itself is gentle
              (no nag), and the link lands directly on the editor. */}
          <a
            href="https://www.tripadvisor.com/UserReviewEdit-g297584-d26352333-WayFind_Trips-Port_Blair_South_Andaman_Island_Andaman_and_Nicobar_Islands.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-background/30 bg-transparent px-5 py-2 text-sm font-medium text-background hover:bg-background/10"
          >
            <span aria-hidden="true">★</span>
            Rate us on TripAdvisor
          </a>
        </div>
        {signedPdfUrl && (
          <p className="mt-2 text-xs text-background/55">
            Your counter-signed PDF is ready. Once you&rsquo;re back home,
            we&rsquo;d love a word on TripAdvisor.
          </p>
        )}
      </div>
    </div>
  );
}

function NpsBlock({
  token,
  bookingId,
  action,
  clientName,
}: {
  token: string;
  bookingId: string;
  action: (
    token: string,
    bookingId: string,
    formData: FormData,
  ) => Promise<void>;
  clientName: string;
}) {
  return (
    <div className="mb-12 rounded-2xl border border-line bg-surface p-8">
      <Eyebrow>A note before you go</Eyebrow>
      <div className="mt-3 font-display text-2xl text-foreground">
        How was the journey, {clientName.split(" ")[0]}?
      </div>
      <p className="mt-2 text-sm text-muted">
        Your candid score helps us refine our craft for the next traveller.
      </p>
      <form
        action={action.bind(null, token, bookingId)}
        className="mt-5 space-y-3"
      >
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 11 }, (_, n) => (
            <label
              key={n}
              className="cursor-pointer rounded-md border border-line px-3 py-1.5 text-sm hover:border-brand"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                required
                className="peer hidden"
              />
              <span className="peer-checked:font-semibold peer-checked:text-brand">
                {n}
              </span>
            </label>
          ))}
        </div>
        <textarea
          name="comment"
          rows={2}
          placeholder="Anything you loved, anything we should refine?"
          className="w-full rounded-md border border-line px-3 py-2 text-sm"
        />
        <button className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background hover:bg-brand">
          Share feedback
        </button>
      </form>
    </div>
  );
}

function ConciergeWidget({
  open,
  setOpen,
  consultant,
  initials,
  onMessage,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  consultant: Consultant;
  initials: string;
  onMessage: () => void;
}) {
  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-5 z-40 w-80 rounded-2xl border border-line bg-surface p-5 shadow-[0_18px_46px_-22px_rgba(26,23,20,0.4)] rl-fade-up">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand font-display text-base font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Your curator
              </div>
              <div className="font-display text-base font-semibold">
                {consultant?.name ?? "WayFind Concierge"}
              </div>
            </div>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <button
              onClick={onMessage}
              className="flex w-full items-center gap-2 rounded-lg border border-line bg-background/40 px-3 py-2 text-foreground hover:border-brand/40"
            >
              <MessageCircle className="h-4 w-4 text-brand" />
              Open chat
            </button>
            {consultant?.phone && (
              <a
                href={`tel:${consultant.phone}`}
                className="flex items-center gap-2 rounded-lg border border-line bg-background/40 px-3 py-2 text-foreground hover:border-brand/40"
              >
                <Phone className="h-4 w-4 text-brand" />
                Direct line — {consultant.phone}
              </a>
            )}
            {consultant?.email && (
              <a
                href={`mailto:${consultant.email}`}
                className="flex items-center gap-2 rounded-lg border border-line bg-background/40 px-3 py-2 text-foreground hover:border-brand/40"
              >
                <Mail className="h-4 w-4 text-brand" />
                {consultant.email}
              </a>
            )}
          </div>
          <p className="mt-4 text-[11px] text-muted">
            Available 24 hours a day, from the moment you depart until you
            return home.
          </p>
        </div>
      )}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-3 rounded-full bg-foreground px-5 text-sm font-medium text-background shadow-[0_18px_46px_-22px_rgba(26,23,20,0.4)] transition-transform hover:scale-[1.02]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-display text-sm font-semibold">
          {initials}
        </span>
        <span className="hidden sm:inline">Your concierge</span>
      </button>
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Refinements / Documents / Messages tabs
// ────────────────────────────────────────────────────────────────────────────

function RefinementsTab({
  approved,
  current,
  delta,
  pax,
  setPax,
  note,
  setNote,
  sel,
  setSel,
  days,
  masters,
  hotelMap,
  dirty,
  pending,
  submitted,
  onSubmit,
}: {
  approved: boolean;
  current: number;
  delta: number;
  pax: { adults: number; children: number };
  setPax: React.Dispatch<
    React.SetStateAction<{ adults: number; children: number }>
  >;
  note: string;
  setNote: (s: string) => void;
  sel: Record<string, { hotelId: string | null; activityIds: string[] }>;
  setSel: React.Dispatch<
    React.SetStateAction<
      Record<string, { hotelId: string | null; activityIds: string[] }>
    >
  >;
  days: Day[];
  masters: Props["masters"];
  hotelMap: Map<string, Hotel>;
  dirty: boolean;
  pending: boolean;
  submitted: boolean;
  onSubmit: () => void;
}) {
  if (approved) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-sm text-muted">
        This journey is sealed. Any onward refinements happen directly with
        your concierge.
      </div>
    );
  }

  return (
    <>
      <div className="sticky top-2 z-10 mb-6 flex items-center justify-between rounded-2xl border border-line bg-surface px-6 py-4 shadow-sm">
        <div className="text-sm">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
            Updated estimate
          </div>
          <div className="mt-1 font-display text-2xl font-semibold text-foreground">
            {inr(current)}
          </div>
        </div>
        <div
          className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${
            delta === 0
              ? "bg-zinc-100 text-zinc-500"
              : delta < 0
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
          }`}
        >
          {delta === 0
            ? "No price change"
            : delta < 0
              ? `▼ Save ${inr(-delta)}`
              : `▲ +${inr(delta)}`}
        </div>
      </div>

      <div className="mb-6 rounded-2xl border border-line bg-surface p-6">
        <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
          Travellers
        </div>
        <div className="flex gap-6">
          <label className="text-sm">
            Adults
            <input
              type="number"
              min={1}
              value={pax.adults}
              onChange={(e) =>
                setPax((p) => ({
                  ...p,
                  adults: Math.max(1, Number(e.target.value) || 1),
                }))
              }
              className="ml-3 w-20 rounded-md border border-line px-2 py-1"
            />
          </label>
          <label className="text-sm">
            Children
            <input
              type="number"
              min={0}
              value={pax.children}
              onChange={(e) =>
                setPax((p) => ({
                  ...p,
                  children: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="ml-3 w-20 rounded-md border border-line px-2 py-1"
            />
          </label>
        </div>
      </div>

      {/* Union of every destinationId referenced by this itinerary's days,
          used as the fallback when an individual day has no destinationId
          set — so we never spill into other regions' masters. */}
      {(() => null)()}
      <div className="space-y-4">
        {days.map((d) => {
          const s = sel[d.id];
          const tripDestIds = Array.from(
            new Set(days.map((dd) => dd.destinationId).filter(Boolean) as string[]),
          );
          const dayScope = d.destinationId
            ? [d.destinationId]
            : tripDestIds;
          const hotelOpts = masters.hotels.filter((h) =>
            dayScope.length === 0 ? true : dayScope.includes(h.destinationId),
          );
          const actOpts = masters.activities.filter((a) =>
            dayScope.length === 0 ? true : dayScope.includes(a.destinationId),
          );
          return (
            <div
              key={d.id}
              className="rounded-2xl border border-line bg-surface p-6"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                Day {String(d.dayNumber).padStart(2, "0")} ·{" "}
                {d.destinationName}
              </div>
              <label className="mt-3 block text-sm">
                <span className="text-muted">Stay</span>
                <select
                  value={s.hotelId ?? ""}
                  onChange={(e) =>
                    setSel((prev) => ({
                      ...prev,
                      [d.id]: {
                        ...prev[d.id],
                        hotelId: e.target.value || null,
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-md border border-line px-2 py-1.5"
                >
                  <option value="">— None —</option>
                  {hotelOpts.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.starRating}★)
                    </option>
                  ))}
                </select>
              </label>
              {actOpts.length > 0 && (
                <div className="mt-4">
                  <div className="text-sm text-muted">Experiences</div>
                  <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {actOpts.map((a) => (
                      <label
                        key={a.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={s.activityIds.includes(a.id)}
                          onChange={(e) =>
                            setSel((prev) => {
                              const cur = new Set(prev[d.id].activityIds);
                              if (e.target.checked) cur.add(a.id);
                              else cur.delete(a.id);
                              return {
                                ...prev,
                                [d.id]: {
                                  ...prev[d.id],
                                  activityIds: [...cur],
                                },
                              };
                            })
                          }
                        />
                        {a.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-6">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
          Special requests
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="Any preferences, anniversaries, dietary notes for your curator?"
          className="w-full rounded-md border border-line px-3 py-2 text-sm"
        />
      </div>

      {submitted ? (
        <p className="mt-6 rounded-2xl border border-green-200 bg-green-50 px-6 py-4 text-sm text-green-800">
          Sent to your curator. They&apos;ll revise the proposal and reply
          shortly.
        </p>
      ) : (
        <button
          onClick={onSubmit}
          disabled={!dirty || pending}
          className="mt-6 rounded-full bg-foreground px-7 py-3 text-sm font-semibold text-background hover:bg-brand disabled:opacity-50"
        >
          {pending ? "Sending…" : "Share refinements with my curator"}
        </button>
      )}
    </>
  );
}

function BriefTab({
  clientFirstName,
  daysUntilDeparture,
  booking,
  travellers,
  supplierBookings,
  destinationNotes,
  consultant,
}: {
  clientFirstName: string;
  daysUntilDeparture: number | null;
  booking: NonNullable<Props["booking"]> | null;
  travellers: NonNullable<Props["travellers"]>;
  supplierBookings: NonNullable<Props["supplierBookings"]>;
  destinationNotes: NonNullable<Props["destinationNotes"]>;
  consultant: Consultant;
}) {
  if (!booking || !booking.departureDate) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-sm text-muted">
        Your departure brief will appear here once your trip is confirmed and
        dates are locked in.
      </div>
    );
  }

  const dep = new Date(booking.departureDate);
  const ret = booking.returnDate ? new Date(booking.returnDate) : null;
  const isImminent =
    daysUntilDeparture !== null && daysUntilDeparture <= 14;
  const headline =
    daysUntilDeparture === null
      ? "Your departure brief"
      : daysUntilDeparture < 0
        ? `On the road — ${Math.abs(daysUntilDeparture)} day${
            Math.abs(daysUntilDeparture) === 1 ? "" : "s"
          } in`
        : daysUntilDeparture === 0
          ? "Bon voyage. Today is the day."
          : daysUntilDeparture === 1
            ? "Tomorrow. One last sleep."
            : `${daysUntilDeparture} days to go.`;

  const hotelConfirmations = supplierBookings.filter(
    (s) => s.service === "hotel",
  );
  const transferConfirmations = supplierBookings.filter(
    (s) => s.service === "transport",
  );

  return (
    <div className="space-y-8">
      {/* Hero plate */}
      <div
        className={`overflow-hidden rounded-3xl border ${
          isImminent ? "border-brand/30" : "border-line"
        }`}
      >
        <div className="relative bg-foreground p-8 text-background">
          <a
            href={`/api/pdf/brief/${booking.id}`}
            target="_blank"
            rel="noreferrer"
            className="absolute right-6 top-6 rounded-full border border-background/25 bg-background/10 px-3 py-1.5 text-[11px] font-medium text-background ring-1 ring-inset ring-background/15 hover:bg-background/20"
          >
            Download brief
          </a>
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-background/65">
            Departure brief · {clientFirstName}
          </div>
          <div className="mt-2 font-display text-4xl font-semibold leading-tight">
            {headline}
          </div>
          <div className="mt-2 text-sm text-background/70">
            Departure{" "}
            <span className="font-medium text-background">
              {dep.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            {ret && (
              <>
                {" "}· return{" "}
                <span className="font-medium text-background">
                  {ret.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                  })}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Travellers */}
      <section>
        <Eyebrow>Who is travelling</Eyebrow>
        {travellers.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Your curator is still finalising the traveller list. Please share
            passport details if not yet sent.
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {travellers.map((t, i) => {
              const passport = t.passportNumber ?? "—";
              const exp = t.passportExpiry
                ? new Date(t.passportExpiry)
                : null;
              const expWarn =
                exp &&
                (exp.getTime() - dep.getTime()) / (1000 * 60 * 60 * 24 * 30) <
                  6;
              return (
                <li
                  key={i}
                  className="rounded-xl border border-line bg-surface px-4 py-3 text-sm"
                >
                  <div className="font-medium text-foreground">
                    {t.firstName} {t.lastName}
                  </div>
                  <div className="text-xs text-muted">
                    {t.type} · Passport {passport}
                    {exp && (
                      <>
                        {" "}· exp{" "}
                        {exp.toLocaleDateString("en-IN", {
                          month: "short",
                          year: "numeric",
                        })}
                      </>
                    )}
                  </div>
                  {expWarn && (
                    <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
                      Passport expires within 6 months of travel
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Confirmations */}
      {(hotelConfirmations.length > 0 || transferConfirmations.length > 0) && (
        <section>
          <Eyebrow>Your confirmations</Eyebrow>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {hotelConfirmations.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-line bg-surface px-4 py-3"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                  Hotel
                </div>
                <div className="mt-1 font-medium text-foreground">
                  {s.supplierName}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  Confirmation{" "}
                  <span className="font-mono text-foreground">
                    {s.confirmationNumber ?? "—"}
                  </span>
                  {s.fromDate && (
                    <>
                      {" "}·{" "}
                      {new Date(s.fromDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                      {s.toDate &&
                        ` → ${new Date(s.toDate).toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short" },
                        )}`}
                    </>
                  )}
                </div>
                {(s.contactPerson || s.contactPhone) && (
                  <div className="mt-1 text-[11px] text-muted">
                    {s.contactPerson}
                    {s.contactPhone && ` · ${s.contactPhone}`}
                  </div>
                )}
              </div>
            ))}
            {transferConfirmations.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-line bg-surface px-4 py-3"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                  Transfer
                </div>
                <div className="mt-1 font-medium text-foreground">
                  {s.supplierName}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {s.confirmationNumber && (
                    <span className="font-mono text-foreground">
                      {s.confirmationNumber}
                    </span>
                  )}
                </div>
                {(s.contactPerson || s.contactPhone) && (
                  <div className="mt-1 text-[11px] text-muted">
                    {s.contactPerson}
                    {s.contactPhone && ` · ${s.contactPhone}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Destination notes */}
      {destinationNotes.length > 0 && (
        <section>
          <Eyebrow>Good to know</Eyebrow>
          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {destinationNotes.map((n) => (
              <div
                key={n.name}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <div className="font-display text-xl font-semibold text-foreground">
                  {n.name}
                </div>
                <dl className="mt-3 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-xs">
                  <dt className="text-muted">Weather</dt>
                  <dd className="text-foreground">{n.weather}</dd>
                  <dt className="text-muted">Currency</dt>
                  <dd className="text-foreground">{n.currency}</dd>
                  <dt className="text-muted">Power</dt>
                  <dd className="text-foreground">{n.voltage}</dd>
                  <dt className="text-muted">Language</dt>
                  <dd className="text-foreground">{n.language}</dd>
                  <dt className="text-muted">Timezone</dt>
                  <dd className="text-foreground">{n.timezone}</dd>
                  <dt className="text-muted">Emergency</dt>
                  <dd className="text-foreground">{n.emergency}</dd>
                  <dt className="text-muted">Customs</dt>
                  <dd className="text-foreground">{n.customs}</dd>
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SOS / 24×7 */}
      <section className="rounded-2xl border border-line bg-foreground p-7 text-background">
        <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-background/65">
          On-the-ground support
        </div>
        <div className="mt-1 font-display text-2xl font-semibold">
          24/7 with you — {consultant?.name ?? "WayFind concierge"}.
        </div>
        <p className="mt-2 max-w-xl text-sm text-background/65">
          Lost luggage, late flight, dinner whim, anything. One message and
          we&apos;re on it.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {consultant?.phone && (
            <a
              href={`tel:${consultant.phone}`}
              className="rounded-full bg-background/10 px-4 py-2 text-background ring-1 ring-inset ring-background/20 hover:bg-background/15"
            >
              <Phone className="mr-2 inline h-3.5 w-3.5" />
              Call {consultant.phone}
            </a>
          )}
          {consultant?.phone && (
            <a
              href={`https://wa.me/${consultant.phone.replace(/[^0-9]/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-background/10 px-4 py-2 text-background ring-1 ring-inset ring-background/20 hover:bg-background/15"
            >
              <MessageCircle className="mr-2 inline h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
          {consultant?.email && (
            <a
              href={`mailto:${consultant.email}`}
              className="rounded-full bg-background/10 px-4 py-2 text-background ring-1 ring-inset ring-background/20 hover:bg-background/15"
            >
              <Mail className="mr-2 inline h-3.5 w-3.5" />
              {consultant.email}
            </a>
          )}
        </div>
      </section>
    </div>
  );
}

function DocumentsTab({
  itineraryId,
  documents,
  uploadDoc,
  token,
}: {
  itineraryId: string;
  token: string;
  documents: Props["documents"];
  uploadDoc?: Props["uploadDoc"];
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line bg-surface p-6">
        <Eyebrow>Your documents</Eyebrow>
        <ul className="mt-4 space-y-2 text-sm">
          <li className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-4 py-3">
            <span>Itinerary PDF</span>
            <a
              href={`/api/pdf/itinerary/${itineraryId}`}
              target="_blank"
              className="text-brand hover:underline"
            >
              Download
            </a>
          </li>
          {documents.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-4 py-3"
            >
              <span>{d.name}</span>
              <a
                href={d.url}
                target="_blank"
                className="text-brand hover:underline"
              >
                {d.type} · download
              </a>
            </li>
          ))}
        </ul>
      </div>

      {uploadDoc && (
        <form
          action={uploadDoc.bind(null, token)}
          className="rounded-2xl border border-line bg-surface p-6"
        >
          <Eyebrow>Upload a document</Eyebrow>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <select
              name="docType"
              className="rounded-md border border-line px-2 py-1.5"
            >
              <option value="passport">Passport</option>
              <option value="visa">Visa application</option>
              <option value="other">Other</option>
            </select>
            <input type="file" name="file" required />
            <button className="rounded-full bg-foreground px-5 py-2 text-background hover:bg-brand">
              Upload
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function MessagesTab({
  token,
  messages,
  sendMessage,
  consultant,
  consultantInitials,
}: {
  token: string;
  messages: Props["messages"];
  sendMessage?: Props["sendMessage"];
  consultant: Consultant;
  consultantInitials: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="border-b border-line px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand font-display text-base font-semibold text-white">
            {consultantInitials}
          </div>
          <div>
            <div className="font-display text-base font-semibold text-foreground">
              {consultant?.name ?? "Your curator"}
            </div>
            <div className="text-xs text-muted">
              Typically responds within minutes during business hours
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-3 px-6 py-5">
        {messages.length === 0 && (
          <p className="text-sm text-muted">
            Start the conversation — your curator will see every message
            immediately.
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-snug ${
              m.sender === "client"
                ? "ml-auto bg-foreground text-background"
                : "bg-background text-foreground ring-1 ring-inset ring-line"
            }`}
          >
            {m.body}
          </div>
        ))}
      </div>
      {sendMessage && (
        <form
          action={sendMessage.bind(null, token)}
          className="flex gap-2 border-t border-line px-6 py-5"
        >
          <input
            name="body"
            required
            placeholder="Type your message…"
            className="flex-1 rounded-full border border-line px-5 py-2.5 text-sm"
          />
          <button className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:bg-brand">
            Send
          </button>
        </form>
      )}
    </div>
  );
}
