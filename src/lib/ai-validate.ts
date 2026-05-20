import { prisma } from "@/lib/prisma";
import type { GeneratedItinerary } from "@/lib/ai";

export type ValidationIssue = {
  level: "error" | "warning";
  code: string;
  dayNumber?: number;
  message: string;
};

export type ValidationReport = {
  passed: boolean;
  issues: ValidationIssue[];
};

// SubAreas considered adjacent (transferable within ~45 min one-way).
const ADJACENT: Record<string, string[]> = {
  Ubud: ["Tabanan", "Mount Batur"],
  Uluwatu: ["Jimbaran", "Nusa Dua"],
  Jimbaran: ["Uluwatu", "Nusa Dua", "Seminyak"],
  "Nusa Dua": ["Uluwatu", "Jimbaran"],
  Seminyak: ["Canggu", "Jimbaran"],
  Canggu: ["Seminyak"],
  Sanur: ["Seminyak"],
  Tabanan: ["Ubud", "Munduk"],
  "Port Blair": ["Chidiya", "Mt. Harriet"],
  Havelock: [],
  "Neil Island": [],
};

function sameOrAdjacent(a?: string | null, b?: string | null) {
  if (!a || !b) return true; // unknown subArea — don't false-positive
  if (a === b) return true;
  return (ADJACENT[a] ?? []).includes(b) || (ADJACENT[b] ?? []).includes(a);
}

const BUDGET_BAND_PER_PAX_NIGHT: Record<string, [number, number]> = {
  comfort: [15000, 30000],
  premium: [30000, 70000],
  luxury: [70000, 150000],
  ultra: [150000, 1_000_000],
};

function categoryOf(activityCategory?: string | null) {
  return (activityCategory ?? "leisure").toLowerCase();
}

export async function validateItinerary(
  gen: GeneratedItinerary,
  ctx: {
    pax: { adults: number; children: number; infants: number };
    budgetRange?: string | null;
    totalPrice?: number;
  },
): Promise<ValidationReport> {
  const issues: ValidationIssue[] = [];

  const allHotelIds = gen.days.map((d) => d.hotelId).filter(Boolean) as string[];
  const allActivityIds = gen.days
    .flatMap((d) => d.activityIds ?? [])
    .filter(Boolean);

  const [hotels, activities] = await Promise.all([
    allHotelIds.length
      ? prisma.hotel.findMany({
          where: { id: { in: allHotelIds } },
          select: { id: true, subArea: true, name: true },
        })
      : Promise.resolve([] as { id: string; subArea: string | null; name: string }[]),
    allActivityIds.length
      ? prisma.activity.findMany({
          where: { id: { in: allActivityIds } },
          select: {
            id: true,
            subArea: true,
            name: true,
            category: true,
            minAgeYears: true,
            intensity: true,
            permitRequired: true,
            advanceNoticeHrs: true,
          },
        })
      : Promise.resolve(
          [] as {
            id: string;
            subArea: string | null;
            name: string;
            category: string;
            minAgeYears: number | null;
            intensity: string | null;
            permitRequired: boolean;
            advanceNoticeHrs: number;
          }[],
        ),
  ]);
  const hotelById = new Map(hotels.map((h) => [h.id, h]));
  const activityById = new Map(activities.map((a) => [a.id, a]));

  // ── E. Area matching ──
  for (const d of gen.days) {
    if (!d.hotelId) continue;
    const hotel = hotelById.get(d.hotelId);
    if (!hotel) {
      issues.push({
        level: "error",
        code: "hotel_unknown",
        dayNumber: d.dayNumber,
        message: `Hotel id ${d.hotelId} is not in the master catalog.`,
      });
      continue;
    }
    for (const aid of d.activityIds ?? []) {
      const a = activityById.get(aid);
      if (!a) {
        issues.push({
          level: "error",
          code: "activity_unknown",
          dayNumber: d.dayNumber,
          message: `Activity ${aid} is not in the master catalog.`,
        });
        continue;
      }
      if (!sameOrAdjacent(hotel.subArea, a.subArea)) {
        issues.push({
          level: "error",
          code: "area_mismatch",
          dayNumber: d.dayNumber,
          message: `Activity "${a.name}" (${a.subArea ?? "?"}) is not in the same or adjacent subArea as hotel "${hotel.name}" (${hotel.subArea ?? "?"}).`,
        });
      }
    }
  }

  // ── D. Stay architecture: detect single-night stays mid-trip ──
  for (let i = 1; i < gen.days.length - 1; i++) {
    const prev = gen.days[i - 1].hotelId;
    const cur = gen.days[i].hotelId;
    const next = gen.days[i + 1].hotelId;
    if (cur && prev !== cur && next !== cur) {
      issues.push({
        level: "warning",
        code: "single_night_stay",
        dayNumber: gen.days[i].dayNumber,
        message: `One-night stay at hotel ${cur} in the middle of the trip — luxury travellers don't change hotels every night. Justify in notes or merge.`,
      });
    }
  }

  // ── F. Pacing ──
  if (gen.days.length > 0) {
    if (gen.days[0].pacingTag !== "arrival" && gen.days[0].pacingTag !== "transit") {
      issues.push({
        level: "warning",
        code: "pacing_arrival",
        dayNumber: 1,
        message: `Day 1 should be tagged "arrival" — got "${gen.days[0].pacingTag}".`,
      });
    }
    const last = gen.days[gen.days.length - 1];
    if (last.pacingTag !== "departure") {
      issues.push({
        level: "warning",
        code: "pacing_departure",
        dayNumber: last.dayNumber,
        message: `Final day should be tagged "departure" — got "${last.pacingTag}".`,
      });
    }
    // No three immersion+ in a row (immersion/hero count as heavy)
    let heavyRun = 0;
    for (const d of gen.days) {
      if (d.pacingTag === "immersion" || d.pacingTag === "hero") {
        heavyRun++;
        if (heavyRun >= 3) {
          issues.push({
            level: "warning",
            code: "pacing_overload",
            dayNumber: d.dayNumber,
            message: `Three consecutive heavy days through day ${d.dayNumber} — insert a "recovery" day.`,
          });
          break;
        }
      } else {
        heavyRun = 0;
      }
    }
    // At least one hero day for trips ≥3 days
    if (gen.days.length >= 3 && !gen.days.some((d) => d.pacingTag === "hero")) {
      issues.push({
        level: "warning",
        code: "pacing_no_hero",
        message: `No "hero" day present — every multi-day trip needs at least one storyline-defining moment.`,
      });
    }
  }

  // ── L. Variety: no more than 2 of the same category in a row ──
  const cats = gen.days.map((d) =>
    (d.activityIds ?? [])
      .map((id) => activityById.get(id)?.category)
      .filter(Boolean)
      .map((c) => categoryOf(c as string)),
  );
  for (let i = 2; i < cats.length; i++) {
    const c0 = cats[i - 2];
    const c1 = cats[i - 1];
    const c2 = cats[i];
    if (c0.length && c1.length && c2.length) {
      const dominant = c0[0];
      if (c1.includes(dominant) && c2.includes(dominant)) {
        issues.push({
          level: "warning",
          code: "variety_streak",
          dayNumber: gen.days[i].dayNumber,
          message: `Three consecutive days dominated by "${dominant}" — alternate categories.`,
        });
      }
    }
  }

  // ── K. Child-age constraints ──
  if (ctx.pax.children > 0 || ctx.pax.infants > 0) {
    for (const d of gen.days) {
      for (const aid of d.activityIds ?? []) {
        const a = activityById.get(aid);
        if (a?.minAgeYears && a.minAgeYears >= 12) {
          issues.push({
            level: "warning",
            code: "age_constraint",
            dayNumber: d.dayNumber,
            message: `Activity "${a.name}" has minAge ${a.minAgeYears}+ but children are travelling.`,
          });
        }
      }
    }
  }

  // ── H. Budget intelligence ──
  if (ctx.budgetRange && ctx.totalPrice && gen.days.length) {
    const key = ctx.budgetRange.toLowerCase();
    const band = BUDGET_BAND_PER_PAX_NIGHT[key];
    if (band) {
      const totalPax = Math.max(1, ctx.pax.adults + ctx.pax.children);
      const perPaxPerNight = ctx.totalPrice / totalPax / gen.days.length;
      const [lo, hi] = band;
      const tolerance = 0.15;
      if (perPaxPerNight < lo * (1 - tolerance)) {
        issues.push({
          level: "warning",
          code: "budget_under",
          message: `Per-pax-per-night ₹${Math.round(perPaxPerNight)} is below the "${key}" band (₹${lo}-₹${hi}). Upgrade hotels or add experiences.`,
        });
      } else if (perPaxPerNight > hi * (1 + tolerance)) {
        issues.push({
          level: "warning",
          code: "budget_over",
          message: `Per-pax-per-night ₹${Math.round(perPaxPerNight)} exceeds the "${key}" band (₹${lo}-₹${hi}).`,
        });
      }
    }
  }

  // ── B. Non-master suggestions sanity ──
  if (!gen.flightSuggestions?.length) {
    issues.push({
      level: "warning",
      code: "no_flights",
      message: `flightSuggestions is empty — at least inbound + outbound legs should be present.`,
    });
  }
  const daysWithoutRestaurants = gen.days.filter(
    (d) => (d.restaurantSuggestions ?? []).length === 0,
  );
  if (daysWithoutRestaurants.length > Math.ceil(gen.days.length / 2)) {
    issues.push({
      level: "warning",
      code: "no_restaurants",
      message: `More than half the days lack restaurantSuggestions — add named non-master venues.`,
    });
  }

  // ── J/N/O: required v2 fields ──
  if (!gen.signatureMoments?.length) {
    issues.push({
      level: "warning",
      code: "no_signature",
      message: `signatureMoments is empty — every multi-night stay needs a hero moment.`,
    });
  }
  if (!gen.preDepartureChecklist?.length) {
    issues.push({
      level: "warning",
      code: "no_checklist",
      message: `preDepartureChecklist is empty — at minimum cover passport/visa/dress/cash.`,
    });
  }

  const passed = !issues.some((i) => i.level === "error");
  return { passed, issues };
}

export function formatIssuesForRetry(report: ValidationReport): string {
  return report.issues
    .map(
      (i) =>
        `- [${i.level}${i.dayNumber ? ` · day ${i.dayNumber}` : ""}] (${i.code}) ${i.message}`,
    )
    .join("\n");
}
