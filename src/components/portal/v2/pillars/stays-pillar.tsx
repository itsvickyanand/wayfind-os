"use client";

import { CinematicGallery } from "@/components/portal/gallery";
import { cover } from "@/lib/cover";

// Mirror the local types from portal-app.tsx so we don't depend on its
// internal type aliases. Keep this minimal.
type Hotel = {
  id: string;
  name: string;
  destinationId: string;
  subArea?: string | null;
  starRating: number;
  amenities?: string | null;
  imageUrls?: string | null;
  description?: string | null;
};

type Day = {
  id: string;
  dayNumber: number;
  hotelId: string | null;
  destinationId: string | null;
  destinationName: string;
};

type StayCard = {
  index: number;
  hotel: Hotel | null;
  nights: number;
  destinationName: string;
  destinationId: string | null;
  dayRange: string; // "Day 1 → Day 3"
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

/**
 * R2 — Stays pillar.
 *
 * A consolidated, hotel-focused view of the trip. No day breakdown here
 * (that lives in Journey); this is the "where am I sleeping and why"
 * answer. Each stay gets a gallery, name, star rating, nights, sub-area,
 * and the operational range of days it covers.
 */
export function StaysPillar({
  days,
  hotelMap,
  destinationCovers,
}: {
  days: Day[];
  hotelMap: Map<string, Hotel>;
  destinationCovers: Record<string, { name: string; coverUrl: string | null }>;
}) {
  // Derive stays from consecutive same-hotel days (mirrors the persistence
  // logic in actions.ts so what the curator sees on staff matches the
  // client portal exactly).
  const stays: StayCard[] = (() => {
    const out: {
      hotel: Hotel | null;
      days: Day[];
      destinationName: string;
      destinationId: string | null;
    }[] = [];
    for (const d of days) {
      const last = out[out.length - 1];
      const sameHotel =
        last &&
        (last.hotel?.id ?? null) === (d.hotelId ?? null);
      if (sameHotel) {
        last!.days.push(d);
      } else {
        out.push({
          hotel: d.hotelId ? hotelMap.get(d.hotelId) ?? null : null,
          days: [d],
          destinationName: d.destinationName,
          destinationId: d.destinationId,
        });
      }
    }
    return out.map((s, i) => ({
      index: i + 1,
      hotel: s.hotel,
      nights: s.days.length,
      destinationName: s.destinationName,
      destinationId: s.destinationId,
      dayRange:
        s.days.length === 1
          ? `Day ${s.days[0].dayNumber}`
          : `Day ${s.days[0].dayNumber} → Day ${s.days[s.days.length - 1].dayNumber}`,
    }));
  })();

  if (stays.length === 0) return null;

  const totalNights = stays.reduce((n, s) => n + s.nights, 0);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
            Where you sleep
          </div>
          <h2 className="mt-1 font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Your stays
          </h2>
          <p className="mt-2 text-sm text-muted">
            Each property was chosen for how it fits this particular journey —
            the room type, the location, the atmosphere at the right moment.
          </p>
        </div>
        <dl className="flex shrink-0 items-end gap-6 text-right">
          <div>
            <dd className="font-display text-3xl font-semibold leading-none text-foreground">
              {stays.length}
            </dd>
            <dt className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              {stays.length === 1 ? "Stay" : "Stays"}
            </dt>
          </div>
          <div>
            <dd className="font-display text-3xl font-semibold leading-none text-foreground">
              {totalNights}
            </dd>
            <dt className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              {totalNights === 1 ? "Night" : "Nights"}
            </dt>
          </div>
        </dl>
      </header>

      <div
        className="grid gap-6"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        }}
      >
        {stays.map((s) => {
          const hotelImages = parseImages(s.hotel?.imageUrls);
          const destCover = s.destinationId
            ? destinationCovers[s.destinationId]?.coverUrl
            : null;
          const images = hotelImages.length > 0
            ? hotelImages
            : destCover
              ? [destCover]
              : [];
          return (
            <article
              key={s.index}
              className="overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <div className="relative h-[260px] w-full bg-foreground">
                {images.length > 0 ? (
                  <CinematicGallery
                    images={images}
                    alt={s.hotel?.name ?? s.destinationName}
                    rounded=""
                    className="h-[260px]"
                    autoMs={7000}
                    showControls={images.length > 1}
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={cover(s.destinationName || `stay-${s.index}`).style}
                  />
                )}
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-5 text-white">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-white/70">
                    Stay {String(s.index).padStart(2, "0")} · {s.nights}{" "}
                    night{s.nights === 1 ? "" : "s"}
                  </div>
                  <div className="mt-1 font-display text-2xl font-semibold leading-tight">
                    {s.hotel?.name ?? "In transit"}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {s.hotel?.starRating ? (
                    <span aria-label={`${s.hotel.starRating} star`}>
                      {"★".repeat(s.hotel.starRating)}
                    </span>
                  ) : null}
                  {s.hotel?.subArea && (
                    <>
                      <span className="text-line">·</span>
                      <span>{s.hotel.subArea}</span>
                    </>
                  )}
                  <span className="text-line">·</span>
                  <span>{s.destinationName}</span>
                  <span className="text-line">·</span>
                  <span>{s.dayRange}</span>
                </div>

                {s.hotel?.description && (
                  <p className="text-sm leading-relaxed text-foreground/80">
                    {s.hotel.description}
                  </p>
                )}

                {s.hotel?.amenities && (
                  <div className="flex flex-wrap gap-1.5">
                    {s.hotel.amenities
                      .split(/[·,]/)
                      .map((a) => a.trim())
                      .filter(Boolean)
                      .slice(0, 6)
                      .map((a, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-line bg-background px-2.5 py-0.5 text-[11px] text-muted"
                        >
                          {a}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
