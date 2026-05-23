"use client";

import { useState } from "react";
import { AiSuggestButton } from "@/components/portal/ai-suggest";
import type { RefineResult, RefineSection } from "@/lib/ai-refine";

type SignatureMoment = { stay: string; moment: string; why: string };
type AlternateOption = { dayNumber: number; swap: string; reason: string };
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

type DayDining = {
  dayNumber: number;
  destinationName?: string | null;
  restaurants: RestaurantSuggestion[];
  externals: ExternalSuggestion[];
};

/**
 * R2 — Experiences pillar.
 *
 * Consolidates the three "this is what makes the trip" surfaces:
 *  • Signature moments — the hero set pieces
 *  • Flexible alternates — what the client can swap
 *  • Dining & bespoke add-ons — restaurants + external vendors, grouped
 *    by destination so the client sees a digestible "this is your food
 *    plan" view instead of stumbling on them per day
 *
 * Filter chips at the top let the client narrow the dining view.
 */
export function ExperiencesPillar({
  token,
  signatureMoments,
  alternates,
  dining,
  refineSuggestion,
}: {
  token: string;
  signatureMoments: SignatureMoment[];
  alternates: AlternateOption[];
  dining: DayDining[];
  refineSuggestion?: (
    token: string,
    section: RefineSection,
    userInstruction: string,
    dayNumber?: number,
  ) => Promise<RefineResult>;
}) {
  const destinations = Array.from(
    new Set(dining.map((d) => d.destinationName).filter(Boolean) as string[]),
  );
  const [destFilter, setDestFilter] = useState<string | "all">("all");

  const filteredDining = dining.filter(
    (d) => destFilter === "all" || d.destinationName === destFilter,
  );

  const allRestaurants = filteredDining.flatMap((d) =>
    d.restaurants.map((r) => ({ ...r, dayNumber: d.dayNumber })),
  );
  const allExternals = filteredDining.flatMap((d) =>
    d.externals.map((e) => ({ ...e, dayNumber: d.dayNumber })),
  );

  if (
    signatureMoments.length === 0 &&
    alternates.length === 0 &&
    allRestaurants.length === 0 &&
    allExternals.length === 0
  ) {
    return null;
  }

  const totalExperiences =
    signatureMoments.length + allRestaurants.length + allExternals.length;

  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
            What you'll do, eat, see
          </div>
          <h2 className="mt-1 font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Experiences
          </h2>
          <p className="mt-2 text-sm text-muted">
            Hero moments, dining picks, and bespoke add-ons your curator
            recommends — all in one view.
          </p>
        </div>
        <dl className="flex shrink-0 items-end gap-6 text-right">
          <div>
            <dd className="font-display text-3xl font-semibold leading-none text-foreground">
              {signatureMoments.length}
            </dd>
            <dt className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              Signature
            </dt>
          </div>
          <div>
            <dd className="font-display text-3xl font-semibold leading-none text-foreground">
              {allRestaurants.length}
            </dd>
            <dt className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              Dining
            </dt>
          </div>
          <div>
            <dd className="font-display text-3xl font-semibold leading-none text-foreground">
              {alternates.length}
            </dd>
            <dt className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              Alternates
            </dt>
          </div>
        </dl>
      </header>
      {/* Suppress unused-var warning for combined counter (kept for future use) */}
      <span className="hidden">{totalExperiences}</span>

      {/* SIGNATURE MOMENTS */}
      {signatureMoments.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Signature moments
            </h3>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
              The hero set-pieces
            </span>
          </div>
          <div
            className="grid gap-4"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            }}
          >
            {signatureMoments.map((m, i) => (
              <article
                key={i}
                className="rounded-2xl border border-line bg-gradient-to-br from-surface to-background p-6"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brand">
                  ✨ {m.stay}
                </div>
                <p className="mt-3 font-display text-lg font-medium leading-snug text-foreground">
                  {m.moment}
                </p>
                {m.why && (
                  <p className="mt-2 text-sm italic text-muted">{m.why}</p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* DINING ROUNDUP */}
      {allRestaurants.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Dining
            </h3>
            {refineSuggestion && (
              <AiSuggestButton
                token={token}
                section="restaurants"
                action={refineSuggestion}
                label="Refine dining picks"
              />
            )}
          </div>
          {destinations.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDestFilter("all")}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  destFilter === "all"
                    ? "bg-foreground text-background"
                    : "border border-line bg-surface text-muted hover:bg-background"
                }`}
              >
                All
              </button>
              {destinations.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDestFilter(d)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    destFilter === d
                      ? "bg-foreground text-background"
                      : "border border-line bg-surface text-muted hover:bg-background"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          <div
            className="grid gap-3"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            }}
          >
            {allRestaurants.map((r, i) => (
              <article
                key={`${r.dayNumber}-${i}`}
                className="rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display text-base font-semibold text-foreground">
                    {r.name}
                  </div>
                  <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted">
                    Day {r.dayNumber}
                  </span>
                </div>
                <div className="mt-1 text-[11px] uppercase tracking-wider text-muted">
                  {[r.cuisine, r.subArea].filter(Boolean).join(" · ")}
                </div>
                {r.why && (
                  <p className="mt-2 text-sm italic leading-snug text-foreground/80">
                    {r.why}
                  </p>
                )}
                {r.reservationNote && (
                  <p className="mt-2 text-[11px] text-muted">
                    📅 {r.reservationNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* BESPOKE ADD-ONS (externals) */}
      {allExternals.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Bespoke add-ons
            </h3>
            {refineSuggestion && (
              <AiSuggestButton
                token={token}
                section="externals"
                action={refineSuggestion}
                label="Refine with AI"
              />
            )}
          </div>
          <p className="mb-4 text-sm text-muted">
            Optional services your curator can arrange on request. Tell us
            which ones to confirm.
          </p>
          <div
            className="grid gap-3"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            }}
          >
            {allExternals.map((e, i) => (
              <article
                key={`${e.dayNumber}-${i}`}
                className="rounded-xl border border-dashed border-line bg-background/40 p-4"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {e.type.replace(/_/g, " ")}
                </div>
                <div className="mt-1 font-display text-base font-semibold text-foreground">
                  {e.name ?? "Curator's pick"}
                </div>
                {e.subArea && (
                  <div className="text-[11px] text-muted">{e.subArea}</div>
                )}
                {e.why && (
                  <p className="mt-2 text-sm italic leading-snug text-foreground/80">
                    {e.why}
                  </p>
                )}
                <div className="mt-2 text-[10px] uppercase tracking-wider text-muted">
                  Day {e.dayNumber}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* FLEXIBLE ALTERNATES — redesigned for long-form swap copy */}
      {alternates.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Flexible alternates
            </h3>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
              {alternates.length} easy swap{alternates.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mb-5 text-sm text-muted">
            If a day doesn't suit, here's what we can swap in. Let your
            curator know.
          </p>
          <div
            className="grid gap-4"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            }}
          >
            {alternates.map((a, i) => {
              // Most swap strings follow "<Type>: <Description>" — split so
              // the type can live in the card header and the description
              // can breathe as the card body without competing for space.
              const colonIdx = a.swap.indexOf(":");
              const swapType =
                colonIdx > 0 && colonIdx < 40
                  ? a.swap.slice(0, colonIdx).trim()
                  : null;
              const swapBody = swapType
                ? a.swap.slice(colonIdx + 1).trim()
                : a.swap;
              return (
                <article
                  key={i}
                  className="group overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-foreground/30"
                >
                  {/* Card header strip — day badge + swap type label */}
                  <header className="flex items-center justify-between gap-3 border-b border-line bg-background/50 px-5 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">
                        Day {a.dayNumber}
                      </span>
                      Alternate
                    </span>
                    {swapType && (
                      <span className="truncate text-[10px] font-medium uppercase tracking-wider text-muted">
                        {swapType}
                      </span>
                    )}
                  </header>

                  {/* Card body — paragraph copy with comfortable line-height */}
                  <div className="space-y-3 p-5">
                    <p className="text-[13.5px] leading-relaxed text-foreground">
                      {swapBody}
                    </p>
                    <div className="border-l-2 border-line pl-3">
                      <p className="text-xs italic leading-relaxed text-muted">
                        {a.reason}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
