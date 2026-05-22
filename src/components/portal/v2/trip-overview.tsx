"use client";

/**
 * Trip-level dashboard rendered above the day-by-day pillar.
 *
 * Just the narrative + headline-count chips now. The day strip moved to
 * sit directly above the Journey slider so it can be interactive
 * (highlight active day + click-to-jump).
 */
export function TripOverview({
  counts,
  narrative,
}: {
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

      {/* Inline metric chips — logo · number · label, in one horizontal row.
          The day strip itself lives above the Journey slider so it can be
          interactive (active-day highlight + click-to-jump). */}
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Metric
          icon="✨"
          label="Signature moments"
          value={counts.signatureMoments}
        />
        <Metric icon="🍽" label="Dining picks" value={counts.diningPicks} />
        <Metric icon="🏨" label="Stays" value={counts.stays} />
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
