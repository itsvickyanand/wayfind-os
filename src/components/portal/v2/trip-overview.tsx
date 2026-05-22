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

      {/* Narrative — full width */}
      {narrative && (
        <p className="text-[15px] leading-relaxed text-foreground/85 lg:text-base">
          {narrative}
        </p>
      )}

      {/* Inline metric chips — logo · number · label, in one horizontal row */}
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Metric
          icon="✨"
          label="Signature moments"
          value={counts.signatureMoments}
        />
        <Metric icon="🍽" label="Dining picks" value={counts.diningPicks} />
        <Metric icon="🏨" label="Stays" value={counts.stays} />
      </div>

      {/* Day strip — full-width grid; cards distribute evenly, wrap to a
          new row on narrow screens. `auto-fit` with a min-width of 120px
          keeps each card legible while filling the container. */}
      <ol
        className="mt-8 grid gap-2"
        style={{
          gridTemplateColumns:
            "repeat(auto-fit, minmax(120px, 1fr))",
        }}
      >
        {days.map((d) => {
          const fc = forecastByDay?.[d.dayNumber];
          const tag = (d.pacingTag ?? "").toLowerCase();
          const pacingEmoji = PACING_EMOJI[tag] ?? "·";
          return (
            <li
              key={d.dayNumber}
              className="rounded-xl border border-line bg-surface px-3.5 py-3 text-xs"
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
    <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2">
      <span className="text-base leading-none">{icon}</span>
      <span className="font-display text-lg font-semibold leading-none text-foreground">
        {value}
      </span>
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted">
        {label}
      </span>
    </div>
  );
}
