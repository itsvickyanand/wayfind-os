"use client";

import type { DailyForecast } from "@/lib/weather";

type DayMini = {
  dayNumber: number;
  dayTitle?: string | null;
  destinationName?: string | null;
  pacingTag?: string | null;
  dateLabel?: string | null; // e.g. "21 Jun"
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
    case "sun": return "☀️";
    case "cloud": return "⛅";
    case "rain": return "🌧️";
    case "storm": return "⛈️";
    case "fog": return "🌫️";
    case "snow": return "❄️";
    case "windy": return "💨";
    default: return "🌤️";
  }
}

/**
 * Trip-level dashboard rendered above the day-by-day pillar.
 *
 * - Horizontal scrollable strip of mini day cards: dayNumber, pacing emoji,
 *   destination, temp (if forecast available).
 * - Headline counts (signature moments, dining picks, stays).
 * - Optional narrative tease (passed in as a paragraph).
 *
 * This is the "5-second understanding" view from the redesign plan.
 */
export function TripOverview({
  days,
  forecastByDay,
  counts,
  narrative,
}: {
  days: DayMini[];
  forecastByDay?: Record<number, DailyForecast | undefined>;
  counts: {
    signatureMoments: number;
    diningPicks: number;
    stays: number;
  };
  narrative?: string | null;
}) {
  return (
    <section className="mb-12">
      <div className="mb-4 text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
        Your journey at a glance
      </div>

      {/* Top zone: narrative + metric cards side-by-side on lg+
          Stacks vertically on mobile; on lg+ the metric cards occupy the
          right rail so the page reads as a true dashboard. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        {narrative ? (
          <p className="text-[15px] leading-relaxed text-foreground/85 lg:text-base">
            {narrative}
          </p>
        ) : (
          <div />
        )}
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2">
          <Metric icon="✨" label="Signature moments" value={counts.signatureMoments} />
          <Metric icon="🍽" label="Dining picks" value={counts.diningPicks} />
          <Metric icon="🏨" label="Stays" value={counts.stays} />
        </div>
      </div>

      {/* Day strip — full width below the dashboard zone */}
      <div className="mt-8 -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-12 lg:px-12">
        <ol className="flex min-w-max gap-2">
          {days.map((d) => {
            const fc = forecastByDay?.[d.dayNumber];
            const tag = (d.pacingTag ?? "").toLowerCase();
            const pacingEmoji = PACING_EMOJI[tag] ?? "·";
            return (
              <li
                key={d.dayNumber}
                className="w-[128px] shrink-0 rounded-xl border border-line bg-surface px-3.5 py-3 text-xs"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-base font-semibold text-foreground">
                    D{String(d.dayNumber).padStart(2, "0")}
                  </span>
                  <span className="text-[11px] text-muted">{d.dateLabel ?? ""}</span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                  <span className="text-sm leading-none">{pacingEmoji}</span>
                  <span className="truncate capitalize">{tag || "—"}</span>
                </div>
                <div className="mt-2 truncate text-[12px] font-medium text-foreground">
                  {d.destinationName ?? "—"}
                </div>
                {fc && (
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted">
                    <span className="text-sm leading-none">{weatherIcon(fc.icon)}</span>
                    {fc.tempMaxC !== null && (
                      <span>{Math.round(fc.tempMaxC)}°</span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <span className="text-xl leading-none">{icon}</span>
      <div className="min-w-0">
        <div className="font-display text-2xl font-semibold leading-tight text-foreground">
          {value}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-muted">
          {label}
        </div>
      </div>
    </div>
  );
}
