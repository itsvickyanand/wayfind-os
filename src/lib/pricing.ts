import { prisma } from "@/lib/prisma";

export type PaxBreakdown = { adults: number; children: number; infants: number };

// Age-band breakdown — preferred when we have Traveller DOB. Falls back to
// the flat PaxBreakdown if not provided.
//
// Bands match the WayFind reference T&Cs:
//   0–5 yrs   → complimentary (infant)
//   5–12 yrs  → charged at child rate
//   12+ yrs   → charged as adult
export type AgeBandPax = {
  adults: number;     // 12+
  childrenPaid: number; // 5-12, charged at priceChild
  infants: number;    // 0-5, free
};

export type ItineraryDayInput = {
  hotelId?: string | null;
  activityIds?: string[];
};

/** Compute age bands from a list of date-of-birth values against a reference
 *  date (defaults to today). Travellers without a DOB are bucketed as adults. */
export function ageBandsFromDob(
  dobs: Array<Date | null | undefined>,
  asOf: Date = new Date(),
): AgeBandPax {
  let adults = 0;
  let childrenPaid = 0;
  let infants = 0;
  for (const dob of dobs) {
    if (!dob) {
      adults++;
      continue;
    }
    const ageYears = (asOf.getTime() - dob.getTime()) / 31557600000; // 365.25d
    if (ageYears < 5) infants++;
    else if (ageYears < 12) childrenPaid++;
    else adults++;
  }
  return { adults, childrenPaid, infants };
}

/** Try DOB-based banding first; fall back to flat counts (where children
 *  conservatively become childrenPaid, infants stay free). */
export async function resolveAgeBandsForLead(
  leadId: string,
  fallback: PaxBreakdown,
  asOf?: Date,
): Promise<AgeBandPax> {
  const travellers = await prisma.traveller.findMany({
    where: { leadId },
    select: { dateOfBirth: true, type: true },
  });
  const dobs = travellers
    .map((t) => t.dateOfBirth)
    .filter((d): d is Date => d instanceof Date);
  if (dobs.length > 0) {
    // If we have DOB for at least one, use bands and pad with adults for any
    // un-DOBed traveller slots up to expected pax total.
    const expectedTotal =
      fallback.adults + fallback.children + fallback.infants;
    while (dobs.length < expectedTotal) {
      // pad as undefined so ageBandsFromDob treats as adult by default
      dobs.push(null as unknown as Date);
    }
    return ageBandsFromDob(dobs, asOf);
  }
  return {
    adults: fallback.adults,
    childrenPaid: fallback.children,
    infants: fallback.infants,
  };
}

export type PriceResult = {
  cost: number;
  markup: number;
  markupPercent: number;
  taxableBase: number;
  gstRate: number;
  tax: number;
  total: number;
  seasonMultiplier: number;
  seasonName: string | null;
  breakdown: {
    accommodation: number;
    activities: number;
  };
};

// Computes an itinerary price from selected masters + the applicable markup rule.
// If a departureDate is supplied, any matching TravelSeason for the
// destination overrides the markup rule's seasonalMultiplier.
export async function priceItinerary(
  days: ItineraryDayInput[],
  pax: PaxBreakdown,
  destinationType: "domestic" | "international",
  options: {
    destinationIds?: string[];
    departureDate?: Date | null;
    leadId?: string;
    ageBands?: AgeBandPax;
  } = {},
): Promise<PriceResult> {
  const hotelIds = days.map((d) => d.hotelId).filter(Boolean) as string[];
  const activityIds = days.flatMap((d) => d.activityIds ?? []);

  const [hotels, activities, rule] = await Promise.all([
    prisma.hotel.findMany({ where: { id: { in: hotelIds } } }),
    prisma.activity.findMany({ where: { id: { in: activityIds } } }),
    prisma.markupRule.findFirst({
      where: { category: destinationType, deletedAt: null },
    }),
  ]);

  const hotelMap = new Map(hotels.map((h) => [h.id, h]));
  const actMap = new Map(activities.map((a) => [a.id, a]));

  // Resolve age bands: explicit > leadId DOB lookup > flat fallback.
  const bands: AgeBandPax = options.ageBands
    ? options.ageBands
    : options.leadId
      ? await resolveAgeBandsForLead(options.leadId, pax, options.departureDate ?? undefined)
      : {
          adults: pax.adults,
          childrenPaid: pax.children,
          infants: pax.infants,
        };

  let accommodation = 0;
  let activitiesCost = 0;
  // Room occupancy: adults + paid-children. Infants share with parents.
  const paxTotal = bands.adults + bands.childrenPaid;

  for (const d of days) {
    if (d.hotelId && hotelMap.has(d.hotelId)) {
      // Rooms ~ 1 per 2 pax, min 1 night per day.
      const rooms = Math.max(1, Math.ceil(paxTotal / 2));
      accommodation += hotelMap.get(d.hotelId)!.contractedRate * rooms;
    }
    for (const aid of d.activityIds ?? []) {
      const a = actMap.get(aid);
      if (!a) continue;
      activitiesCost +=
        a.priceAdult * bands.adults +
        a.priceChild * bands.childrenPaid;
      // infants intentionally free per default policy
    }
  }

  const cost = accommodation + activitiesCost;
  const markupPercent = rule?.markupPercent ?? 15;
  const gstRate = rule?.gstRate ?? 5;

  // Resolve a TravelSeason multiplier when destination + date are known.
  let seasonMultiplier = rule?.seasonalMultiplier ?? 1;
  let seasonName: string | null = null;
  if (options.departureDate && (options.destinationIds?.length ?? 0) > 0) {
    const season = await prisma.travelSeason.findFirst({
      where: {
        destinationId: { in: options.destinationIds! },
        startDate: { lte: options.departureDate },
        endDate: { gte: options.departureDate },
        deletedAt: null,
      },
      orderBy: { multiplier: "desc" },
    });
    if (season) {
      seasonMultiplier = season.multiplier;
      seasonName = season.name;
    }
  }

  const markup = (cost * markupPercent) / 100;
  const taxableBase = (cost + markup) * seasonMultiplier;
  const tax = (taxableBase * gstRate) / 100;
  const total = Math.round(taxableBase + tax);

  return {
    cost,
    markup,
    markupPercent,
    taxableBase,
    gstRate,
    tax,
    total,
    seasonMultiplier,
    seasonName,
    breakdown: { accommodation, activities: activitiesCost },
  };
}

export function inr(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}
