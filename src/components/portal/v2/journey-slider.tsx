"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Sun, Sunset, Moon } from "lucide-react";
import type { DailyForecast } from "@/lib/weather";
import { WeatherStrip } from "@/components/weather-strip";
import { CinematicGallery } from "@/components/portal/gallery";
import { cover } from "@/lib/cover";
import { AiSuggestButton } from "@/components/portal/ai-suggest";
import type { RefineResult, RefineSection } from "@/lib/ai-refine";

// ── Mirror the local types from portal-app.tsx so this file stays decoupled.
type RestaurantSuggestion = {
  name: string;
  subArea?: string;
  cuisine?: string;
  why?: string;
  reservationNote?: string;
};
type ExternalSuggestion = {
  type: string;
  name?: string;
  subArea?: string;
  why?: string;
};
type Day = {
  id: string;
  dayNumber: number;
  dayTitle?: string | null;
  destinationId: string | null;
  destinationName: string;
  hotelId: string | null;
  hotelName?: string | null;
  activityIds: string[];
  morning?: string | null;
  afternoon?: string | null;
  evening?: string | null;
  meals?: string | null;
  notes?: string | null;
  pacingTag?: string | null;
  restaurantSuggestions?: RestaurantSuggestion[];
  externalSuggestions?: ExternalSuggestion[];
};
type Hotel = {
  id: string;
  name: string;
  destinationId: string;
  subArea?: string | null;
  starRating: number;
  imageUrls?: string | null;
  description?: string | null;
};
type Activity = {
  id: string;
  name: string;
  destinationId: string;
  // The portal-app's local Activity type doesn't carry category/intensity,
  // so both are optional here. We render whichever the row provides.
  category?: string;
  duration?: string | null;
  intensity?: string | null;
  description?: string | null;
  imageUrls?: string | null;
};

function parseImages(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
  } catch {
    return raw.includes(",") ? raw.split(",").map((s) => s.trim()) : [raw];
  }
}

const PACING_LABEL: Record<string, string> = {
  arrival: "Arrival",
  immersion: "Immersion",
  hero: "Hero day",
  recovery: "Recovery",
  departure: "Departure",
  transit: "In transit",
};

const PACING_EMOJI: Record<string, string> = {
  arrival: "🛬",
  immersion: "🌿",
  hero: "✨",
  recovery: "🧖",
  departure: "🛫",
  transit: "🚐",
};

function weatherIcon(icon: DailyForecast["icon"]) {
  switch (icon) {
    case "sun":
      return "☀️";
    case "cloud":
      return "⛅";
    case "rain":
      return "🌧️";
    case "storm":
      return "⛈️";
    case "fog":
      return "🌫️";
    case "snow":
      return "❄️";
    case "windy":
      return "💨";
    default:
      return "🌤️";
  }
}

function dateLabelFor(departureDate: string | null | undefined, dayNumber: number): string | null {
  if (!departureDate) return null;
  const d = new Date(departureDate);
  d.setDate(d.getDate() + (dayNumber - 1));
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

// ────────────────────────────────────────────────────────────────────────────
// The slider
// ────────────────────────────────────────────────────────────────────────────

export function JourneySlider({
  token,
  days,
  hotelMap,
  actMap,
  destinationCovers,
  forecastByDay,
  departureDate,
  refineSuggestion,
}: {
  token: string;
  days: Day[];
  hotelMap: Map<string, Hotel>;
  actMap: Map<string, Activity>;
  destinationCovers: Record<string, { name: string; coverUrl: string | null }>;
  forecastByDay?: Record<number, DailyForecast | undefined>;
  departureDate?: string | null;
  refineSuggestion?: (
    token: string,
    section: RefineSection,
    userInstruction: string,
    dayNumber?: number,
  ) => Promise<RefineResult>;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  // Respect reduced motion for users who request it.
  const prefersReduced = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Observe which slide is "most visible" → drives the progress bar + dots.
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window))
      return;
    const root = trackRef.current;
    if (!root) return;

    const targets = slideRefs.current.filter(
      (el): el is HTMLElement => el !== null,
    );
    let lastRatios = new Map<Element, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          lastRatios.set(e.target, e.intersectionRatio);
        }
        // Find the target with the highest intersection ratio.
        let bestEl: Element | null = null;
        let best = 0;
        for (const [el, ratio] of lastRatios) {
          if (ratio > best) {
            best = ratio;
            bestEl = el;
          }
        }
        if (bestEl) {
          const idx = targets.indexOf(bestEl as HTMLElement);
          if (idx >= 0) setActiveIdx(idx);
        }
      },
      {
        root,
        // Trigger updates often along the horizontal axis.
        threshold: Array.from({ length: 11 }, (_, i) => i / 10),
      },
    );

    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [days.length]);

  // Smooth-scroll to a given slide index (respecting reduced motion).
  const scrollToIdx = useCallback(
    (idx: number) => {
      const root = trackRef.current;
      const target = slideRefs.current[idx];
      if (!root || !target) return;
      const left =
        target.offsetLeft -
        root.offsetLeft -
        (root.clientWidth - target.clientWidth) / 2;
      root.scrollTo({
        left,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    },
    [prefersReduced],
  );

  const prev = () => scrollToIdx(Math.max(0, activeIdx - 1));
  const next = () => scrollToIdx(Math.min(days.length - 1, activeIdx + 1));

  // Keyboard left/right when focus is inside the slider.
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
  }

  const pct = ((activeIdx + 1) / Math.max(1, days.length)) * 100;
  const activeDay = days[activeIdx];

  return (
    <section
      aria-label="Day-by-day journey"
      className="relative"
      onKeyDown={onKeyDown}
      tabIndex={-1}
    >
      {/* ── Interactive day strip ──
          Each mini-card shows pacing, destination and weather. The active
          day matches the slide currently in view and is highlighted with
          the foreground colour. Click any card to jump to that day. */}
      <ol
        className="mb-6 grid gap-2"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))" }}
      >
        {days.map((d, i) => {
          const isActive = i === activeIdx;
          const fc = forecastByDay?.[d.dayNumber];
          const tag = (d.pacingTag ?? "").toLowerCase();
          const pacingEmoji = PACING_EMOJI[tag] ?? "·";
          const label = dateLabelFor(departureDate, d.dayNumber);
          return (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => scrollToIdx(i)}
                aria-current={isActive ? "true" : undefined}
                aria-label={`Day ${d.dayNumber}${
                  d.destinationName ? ` · ${d.destinationName}` : ""
                }`}
                className={`group w-full rounded-xl border px-3 py-2.5 text-left text-xs transition-all duration-300 ${
                  isActive
                    ? "border-foreground bg-foreground text-background shadow-[0_8px_22px_-12px_rgba(26,23,20,0.4)]"
                    : "border-line bg-surface text-foreground hover:border-foreground/40 hover:bg-background"
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className={`font-display text-base font-semibold ${
                      isActive ? "text-background" : "text-foreground"
                    }`}
                  >
                    D{String(d.dayNumber).padStart(2, "0")}
                  </span>
                  {label && (
                    <span
                      className={`text-[11px] ${
                        isActive ? "text-background/70" : "text-muted"
                      }`}
                    >
                      {label}
                    </span>
                  )}
                </div>
                <div
                  className={`mt-1 flex items-center gap-1.5 text-[11px] ${
                    isActive ? "text-background/85" : "text-muted"
                  }`}
                >
                  <span className="text-sm leading-none">{pacingEmoji}</span>
                  <span className="truncate capitalize">{tag || "—"}</span>
                </div>
                <div
                  className={`mt-1.5 truncate text-[12px] font-medium ${
                    isActive ? "text-background" : "text-foreground"
                  }`}
                >
                  {d.destinationName ?? "—"}
                </div>
                {fc && (
                  <div
                    className={`mt-1.5 flex items-center gap-1 text-[11px] ${
                      isActive ? "text-background/85" : "text-muted"
                    }`}
                  >
                    <span className="text-sm leading-none">
                      {weatherIcon(fc.icon)}
                    </span>
                    {fc.tempMaxC !== null && (
                      <span>{Math.round(fc.tempMaxC)}°</span>
                    )}
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {/* ── Header with progress + nav buttons ── */}
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
            Your journey, day by day
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <h2 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
              Day {String(activeIdx + 1).padStart(2, "0")}
            </h2>
            <span className="text-sm text-muted">
              of {days.length}
              {activeDay?.destinationName ? ` · ${activeDay.destinationName}` : ""}
              {activeDay?.pacingTag
                ? ` · ${PACING_LABEL[activeDay.pacingTag.toLowerCase()] ?? activeDay.pacingTag}`
                : ""}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prev}
            disabled={activeIdx === 0}
            aria-label="Previous day"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-foreground transition-all hover:bg-foreground hover:text-background disabled:opacity-40 disabled:hover:bg-surface disabled:hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={activeIdx >= days.length - 1}
            aria-label="Next day"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-foreground transition-all hover:bg-foreground hover:text-background disabled:opacity-40 disabled:hover:bg-surface disabled:hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      <div className="mb-5 h-1 w-full overflow-hidden rounded-full bg-line/60">
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* ── Slider track ──
          One card per visible viewport. Each slide is w-full of the
          track's inner area, so neighbour cards never peek into view.
          The native scrollbar is hidden to keep the rail clean. */}
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {days.map((d, i) => {
          const isActive = i === activeIdx;
          return (
            <article
              key={d.id}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              role="group"
              aria-roledescription="slide"
              aria-label={`Day ${d.dayNumber} of ${days.length}`}
              data-active={isActive ? "true" : "false"}
              // Natural-height card. Content drives the height; no
              // internal column scrolling. The slider still snaps one
              // card per viewport horizontally.
              className={`relative w-full shrink-0 snap-center overflow-hidden rounded-2xl border border-line bg-surface transition-[opacity,transform,box-shadow] duration-500 ease-out ${
                isActive
                  ? "opacity-100 scale-100 shadow-[0_18px_46px_-22px_rgba(26,23,20,0.18)]"
                  : "opacity-95 scale-[0.995]"
              }`}
            >
              <DayCardBody
                day={d}
                hotel={d.hotelId ? hotelMap.get(d.hotelId) ?? null : null}
                activities={
                  d.activityIds
                    .map((id) => actMap.get(id))
                    .filter(Boolean) as Activity[]
                }
                destinationCover={
                  d.destinationId
                    ? destinationCovers[d.destinationId] ?? null
                    : null
                }
                forecast={forecastByDay?.[d.dayNumber]}
                token={token}
                refineSuggestion={refineSuggestion}
              />
            </article>
          );
        })}
      </div>

      {/* ── Dot indicators ── */}
      <div
        className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
        role="tablist"
        aria-label="Jump to day"
      >
        {days.map((d, i) => {
          const isActive = i === activeIdx;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Day ${d.dayNumber}`}
              onClick={() => scrollToIdx(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                isActive
                  ? "w-7 bg-foreground"
                  : "w-1.5 bg-line hover:bg-muted"
              }`}
            />
          );
        })}
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// One day card (body of each slide)
// ────────────────────────────────────────────────────────────────────────────

function DayCardBody({
  day,
  hotel,
  activities,
  destinationCover,
  forecast,
  token,
  refineSuggestion,
}: {
  day: Day;
  hotel: Hotel | null;
  activities: Activity[];
  destinationCover: { name: string; coverUrl: string | null } | null;
  forecast: DailyForecast | undefined;
  token: string;
  refineSuggestion?: (
    token: string,
    section: RefineSection,
    userInstruction: string,
    dayNumber?: number,
  ) => Promise<RefineResult>;
}) {
  const hotelImages = parseImages(hotel?.imageUrls);
  const heroImages =
    hotelImages.length > 0
      ? hotelImages
      : destinationCover?.coverUrl
        ? [destinationCover.coverUrl]
        : [];
  const heading = day.dayTitle || day.destinationName || "Your day";
  const pacingLabel = day.pacingTag
    ? PACING_LABEL[day.pacingTag.toLowerCase()] ?? day.pacingTag
    : null;

  return (
    <>
      {/* HERO */}
      <div className="relative h-[300px] w-full overflow-hidden sm:h-[360px]">
        {heroImages.length > 0 ? (
          <CinematicGallery
            images={heroImages}
            alt={heading}
            rounded=""
            className="h-full"
            autoMs={7500}
            showControls={hotelImages.length > 1}
          />
        ) : (
          <div
            className="h-full w-full"
            style={cover(day.destinationName || `day-${day.dayNumber}`).style}
          />
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/55 via-black/10 to-transparent p-6 text-white sm:p-8">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.32em] text-white/85">
            Day {String(day.dayNumber).padStart(2, "0")}
            {day.destinationName ? (
              <>
                <span className="text-white/40">·</span>
                <span>{day.destinationName}</span>
              </>
            ) : null}
            {pacingLabel ? (
              <>
                <span className="text-white/40">·</span>
                <span>{pacingLabel}</span>
              </>
            ) : null}
          </div>
          <div className="mt-2 max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">
            {heading}
          </div>
        </div>
      </div>

      {/* WEATHER */}
      {forecast && (
        <div className="border-b border-line bg-background/60 px-6 py-4 sm:px-8">
          <WeatherStrip forecast={forecast} />
        </div>
      )}

      {/* BODY GRID — story left, stay+activities right on lg+ */}
      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1.15fr_1fr]">
        {/* LEFT — STORY */}
        <div className="space-y-5 border-line p-6 sm:p-8 lg:border-r">
          <div>
            <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
              The story
            </div>
            <ul className="space-y-3 text-sm leading-relaxed text-foreground">
              {day.morning && (
                <SlotLine
                  icon={<Sun className="h-3.5 w-3.5" />}
                  text={day.morning}
                />
              )}
              {day.afternoon && (
                <SlotLine
                  icon={<Sunset className="h-3.5 w-3.5" />}
                  text={day.afternoon}
                />
              )}
              {day.evening && (
                <SlotLine
                  icon={<Moon className="h-3.5 w-3.5" />}
                  text={day.evening}
                />
              )}
              {!day.morning && !day.afternoon && !day.evening && (
                <li className="text-muted">
                  Your curator will write this day's narrative shortly.
                </li>
              )}
            </ul>
          </div>

          {day.meals && (
            <div className="rounded-lg border border-line bg-background/40 p-3 text-xs text-muted">
              <span className="font-semibold text-foreground">Meals: </span>
              {day.meals}
            </div>
          )}

          {day.notes && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {day.notes}
            </div>
          )}
        </div>

        {/* RIGHT — STAY + ACTIVITIES + DINING */}
        <div className="space-y-5 bg-background/30 p-6 sm:p-8">
          {hotel && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                Where you stay
              </div>
              <div className="mt-1 font-display text-xl font-semibold text-foreground">
                {hotel.name}
              </div>
              <div className="mt-1 text-xs text-muted">
                {"★".repeat(hotel.starRating)}
                {hotel.subArea ? ` · ${hotel.subArea}` : ""}
              </div>
            </div>
          )}

          {activities.length > 0 && (
            <div>
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
                Experiences
              </div>
              <ul className="space-y-2">
                {activities.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-xl border border-line bg-surface p-3"
                  >
                    <div className="text-sm font-semibold text-foreground">
                      {a.name}
                    </div>
                    <div className="mt-0.5 text-[11px] uppercase tracking-wider text-muted">
                      {[a.category, a.duration, a.intensity]
                        .filter(Boolean)
                        .join(" · ") || "Experience"}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {day.restaurantSuggestions && day.restaurantSuggestions.length > 0 && (
            <div className="rounded-xl border border-dashed border-line bg-background/40 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                  Curator's table
                </div>
                {refineSuggestion && (
                  <AiSuggestButton
                    token={token}
                    section="restaurants"
                    dayNumber={day.dayNumber}
                    action={refineSuggestion}
                    label="Refine"
                  />
                )}
              </div>
              <ul className="space-y-2">
                {day.restaurantSuggestions.map((r, i) => (
                  <li key={i} className="text-xs">
                    <div className="font-semibold text-foreground">
                      {r.name}
                    </div>
                    <div className="text-muted">
                      {[r.cuisine, r.subArea].filter(Boolean).join(" · ")}
                    </div>
                    {r.why && (
                      <div className="mt-0.5 italic text-muted">{r.why}</div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {day.externalSuggestions && day.externalSuggestions.length > 0 && (
            <div className="rounded-xl border border-dashed border-line bg-background/40 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                  Bespoke add-ons
                </div>
                {refineSuggestion && (
                  <AiSuggestButton
                    token={token}
                    section="externals"
                    dayNumber={day.dayNumber}
                    action={refineSuggestion}
                    label="Refine"
                  />
                )}
              </div>
              <ul className="space-y-1.5">
                {day.externalSuggestions.map((e, i) => (
                  <li key={i} className="text-xs">
                    <span className="font-semibold capitalize text-foreground">
                      {e.type.replace(/_/g, " ")}
                    </span>
                    {e.name ? (
                      <span className="text-muted"> · {e.name}</span>
                    ) : null}
                    {e.why ? (
                      <div className="mt-0.5 italic text-muted">{e.why}</div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SlotLine({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-background text-muted">
        {icon}
      </span>
      <span>{text}</span>
    </li>
  );
}
