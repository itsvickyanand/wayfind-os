/**
 * Pre-generated demo itineraries — populated against a freshly seeded
 * catalogue so the app looks lived-in for sales walkthroughs and screenshots.
 *
 * Idempotent: keyed on `tripId`. Existing itineraries are skipped.
 *
 *   npx tsx prisma/seed-itineraries.ts
 *
 * Picks real hotels + activities from the master catalog by subArea, falls
 * back gracefully if a particular subArea is empty.
 */
import { PrismaClient } from "@prisma/client";
import { priceItinerary } from "../src/lib/pricing";

const p = new PrismaClient();

async function destByName(name: string) {
  const d = await p.destination.findFirst({ where: { name } });
  if (!d) throw new Error(`Destination "${name}" missing — run seed-bali-andaman first`);
  return d;
}

async function hotelsInSubArea(
  destinationId: string,
  subArea: string,
  limit = 3,
) {
  return p.hotel.findMany({
    where: { destinationId, subArea, deletedAt: null, status: "active" },
    orderBy: { contractedRate: "desc" },
    take: limit,
  });
}

async function activitiesInSubArea(
  destinationId: string,
  subArea: string,
  limit = 6,
) {
  return p.activity.findMany({
    where: { destinationId, subArea, deletedAt: null, status: "active" },
    take: limit,
  });
}

// Fallback when subArea filter returns 0 hotels — pick any in the destination.
async function anyHotel(destinationId: string) {
  return p.hotel.findFirst({
    where: { destinationId, deletedAt: null, status: "active" },
    orderBy: { contractedRate: "desc" },
  });
}
async function anyActivities(destinationId: string, limit = 3) {
  return p.activity.findMany({
    where: { destinationId, deletedAt: null, status: "active" },
    take: limit,
  });
}

type DayPlan = {
  dayNumber: number;
  dayTitle: string;
  destinationId: string;
  hotelId: string | null;
  activityIds: string[];
  morning: string;
  afternoon: string;
  evening: string;
  meals: string;
  pacingTag: string;
  notes?: string;
};

async function ensureLead(opts: {
  contactName: string;
  email: string;
  phone: string;
  city: string;
  destinationInterest: string;
  budgetRange: string;
  pax: { adults: number; children: number; infants?: number };
  notes: string;
  ownerEmail: string;
}) {
  const existing = await p.lead.findFirst({
    where: { contactName: opts.contactName, email: opts.email },
  });
  if (existing) return existing;
  const owner = await p.user.findFirst({ where: { email: opts.ownerEmail } });
  return p.lead.create({
    data: {
      contactName: opts.contactName,
      email: opts.email,
      phone: opts.phone,
      city: opts.city,
      source: "demo_seed",
      destinationInterest: opts.destinationInterest,
      paxAdults: opts.pax.adults,
      paxChildren: opts.pax.children,
      paxInfants: opts.pax.infants ?? 0,
      budgetRange: opts.budgetRange,
      notes: opts.notes,
      ownerId: owner?.id,
      stage: "itinerary_shared",
    },
  });
}

async function createItinerary(opts: {
  leadId: string;
  tripId: string;
  title: string;
  subtitle: string;
  narrative: string;
  brief: string;
  days: DayPlan[];
  destinationIds: string[];
  departureDate: Date;
  signatureMoments: { stay: string; moment: string; why: string }[];
  preDepartureChecklist: string[];
  flightSuggestions: {
    leg: string;
    carrier: string;
    flightNumber: string;
    depart: string;
    arrive: string;
    durationHrs?: number;
    note?: string;
  }[];
}) {
  const existing = await p.itinerary.findUnique({
    where: { tripId: opts.tripId },
  });
  if (existing) return existing;

  // Initial create
  const it = await p.itinerary.create({
    data: {
      leadId: opts.leadId,
      tripId: opts.tripId,
      version: 1,
      status: "sent",
      title: opts.title,
      subtitle: opts.subtitle,
      narrative: opts.narrative,
      brief: opts.brief,
      departureDate: opts.departureDate,
      destinationIds: JSON.stringify(opts.destinationIds),
      signatureMoments: JSON.stringify(opts.signatureMoments),
      preDepartureChecklist: JSON.stringify(opts.preDepartureChecklist),
      flightSuggestions: JSON.stringify(opts.flightSuggestions),
      days: {
        create: opts.days.map((d) => ({
          dayNumber: d.dayNumber,
          dayTitle: d.dayTitle,
          destinationId: d.destinationId,
          hotelId: d.hotelId,
          items: JSON.stringify({
            activityIds: d.activityIds,
            morning: d.morning,
            afternoon: d.afternoon,
            evening: d.evening,
            meals: d.meals,
            pacingTag: d.pacingTag,
          }),
          notes: d.notes ?? "",
        })),
      },
    },
  });

  // Price the itinerary using the real pricing engine
  const lead = await p.lead.findUnique({ where: { id: opts.leadId } });
  if (lead) {
    const dest = await p.destination.findFirst({
      where: { id: opts.destinationIds[0] },
    });
    const price = await priceItinerary(
      opts.days.map((d) => ({
        hotelId: d.hotelId,
        activityIds: d.activityIds,
      })),
      {
        adults: lead.paxAdults,
        children: lead.paxChildren,
        infants: lead.paxInfants,
      },
      dest?.type === "international" ? "international" : "domestic",
      {
        destinationIds: opts.destinationIds,
        departureDate: opts.departureDate,
      },
    );
    await p.itinerary.update({
      where: { id: it.id },
      data: {
        totalPrice: price.total,
        markup: price.markup,
        seasonName: price.seasonName,
        seasonMultiplier: price.seasonMultiplier,
      },
    });

    // Attach a quotation
    const qCount = await p.quotation.count();
    await p.quotation.create({
      data: {
        leadId: opts.leadId,
        itineraryId: it.id,
        number: `WFT/Q/2026-27/${String(qCount + 1).padStart(3, "0")}`,
        status: "sent",
        lineItems: JSON.stringify([
          {
            category: "accommodation",
            detail: "All stays — taxes included",
            amount: price.breakdown.accommodation,
          },
          {
            category: "activities",
            detail: "Hand-picked experiences",
            amount: price.breakdown.activities,
          },
          {
            category: "markup",
            detail: `Service fee (${price.markupPercent}%)`,
            amount: price.markup,
          },
        ]),
        subtotal: price.cost + price.markup,
        tax: price.tax,
        total: price.total,
      },
    });
  }

  return it;
}

async function main() {
  const bali = await destByName("Bali");
  const andaman = await destByName("Andaman");

  // Resolve real catalogue entries to attach
  const [
    ubudHotels,
    uluwatuHotels,
    seminyakHotels,
    havelockHotels,
    portBlairHotels,
  ] = await Promise.all([
    hotelsInSubArea(bali.id, "Ubud"),
    hotelsInSubArea(bali.id, "Uluwatu"),
    hotelsInSubArea(bali.id, "Seminyak"),
    hotelsInSubArea(andaman.id, "Havelock"),
    hotelsInSubArea(andaman.id, "Port Blair"),
  ]);
  const [
    ubudActs,
    uluwatuActs,
    seminyakActs,
    havelockActs,
    portBlairActs,
  ] = await Promise.all([
    activitiesInSubArea(bali.id, "Ubud"),
    activitiesInSubArea(bali.id, "Uluwatu"),
    activitiesInSubArea(bali.id, "Seminyak"),
    activitiesInSubArea(andaman.id, "Havelock"),
    activitiesInSubArea(andaman.id, "Port Blair"),
  ]);

  // Last-resort fallbacks if the subArea backfill didn't tag enough rows
  const ubudHotel =
    ubudHotels[0] ?? uluwatuHotels[0] ?? (await anyHotel(bali.id));
  const uluwatuHotel =
    uluwatuHotels[0] ?? seminyakHotels[0] ?? (await anyHotel(bali.id));
  const seminyakHotel =
    seminyakHotels[0] ?? uluwatuHotels[0] ?? (await anyHotel(bali.id));
  const havelockHotel = havelockHotels[0] ?? (await anyHotel(andaman.id));
  const portBlairHotel = portBlairHotels[0] ?? (await anyHotel(andaman.id));
  if (
    !ubudHotel ||
    !uluwatuHotel ||
    !seminyakHotel ||
    !havelockHotel ||
    !portBlairHotel
  ) {
    throw new Error("Catalogue is empty — seed Bali + Andaman first");
  }
  const ubudActIds = (ubudActs.length ? ubudActs : await anyActivities(bali.id))
    .map((a) => a.id);
  const uluwatuActIds = (uluwatuActs.length
    ? uluwatuActs
    : await anyActivities(bali.id)
  ).map((a) => a.id);
  const seminyakActIds = (seminyakActs.length
    ? seminyakActs
    : await anyActivities(bali.id)
  ).map((a) => a.id);
  const havelockActIds = (havelockActs.length
    ? havelockActs
    : await anyActivities(andaman.id)
  ).map((a) => a.id);
  const portBlairActIds = (portBlairActs.length
    ? portBlairActs
    : await anyActivities(andaman.id)
  ).map((a) => a.id);

  // ─── Itinerary 1: Bali honeymoon ──────────────────────────────────────
  const lead1 = await ensureLead({
    contactName: "Aarav & Riya Sharma",
    email: "aarav.sharma@example.com",
    phone: "+91 98100 11111",
    city: "Bangalore",
    destinationInterest: "Bali",
    budgetRange: "luxury",
    pax: { adults: 2, children: 0 },
    notes: "Honeymoon. First international trip together. Anniversary 14 March.",
    ownerEmail: "sales@redletter.test",
  });
  await createItinerary({
    leadId: lead1.id,
    tripId: "WFT-2603001",
    title: "An Island Honeymoon — Ubud & Uluwatu",
    subtitle: "Six unhurried days between rice terraces and cliff-edge sunsets.",
    narrative:
      "You begin in Ubud, where mornings start with mist over rice paddies and the slow ring of temple bells. After three nights of stillness — yoga, water blessings, long lunches at the long table — your driver carries you south. The road bends through bamboo forests and breaks open at the cliffs of Uluwatu. The Indian Ocean is suddenly everywhere. You spend the final stretch closer to the sky than the road: a clifftop villa, sunset Kecak at the temple, dinner at the Rock Bar with your feet still warm from the day.\n\nWayFind has arranged every transfer, every reservation, every quiet courtesy you'll need. Your only job is to be present.",
    brief:
      "Honeymoon couple, 6 days Bali, luxury, vegetarian-friendly. Anniversary mid-trip. Want rice paddies + cliff/sea split.",
    departureDate: new Date("2026-03-12"),
    destinationIds: [bali.id],
    days: [
      {
        dayNumber: 1,
        dayTitle: "Arrival in the Rice Paddies",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: [],
        morning: "Land at Denpasar. Your private SUV waits curbside with iced lemongrass tea.",
        afternoon: "13:30 — arrive in Sayan. A late check-in with welcome flowers in your villa.",
        evening: "19:30 — dinner at the property's open-air pavilion; early to bed.",
        meals: "Dinner in-villa",
        pacingTag: "arrival",
      },
      {
        dayNumber: 2,
        dayTitle: "Of Mist and Temple Bells",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: ubudActIds.slice(0, 2),
        morning: "06:30 — coffee on the terrace as Tegalalang's rice paddies rise out of the mist.",
        afternoon: "12:30 — private long lunch at Locavore NXT.",
        evening: "18:00 — a holy-water blessing at Tirta Empul, sarong provided by the temple.",
        meals: "Breakfast in-villa · lunch at Locavore",
        pacingTag: "immersion",
      },
      {
        dayNumber: 3,
        dayTitle: "A Day in the Hands of the Forest",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: ubudActIds.slice(2, 4),
        morning: "08:00 — sound healing at Pyramids of Chi, just the two of you.",
        afternoon: "14:00 — long, slow Balinese massage in your private villa garden.",
        evening: "19:30 — anniversary dinner laid out in the rice paddies — candles, gamelan trio.",
        meals: "Breakfast in-villa · in-villa anniversary dinner",
        pacingTag: "hero",
        notes:
          "Anniversary night. WayFind arranges the in-paddy table with the hotel — confirm 72h ahead.",
      },
      {
        dayNumber: 4,
        dayTitle: "South to the Cliffs",
        destinationId: bali.id,
        hotelId: uluwatuHotel.id,
        activityIds: [],
        morning: "10:00 — check-out, private SUV transfer Sayan → Uluwatu (~105 min, one coffee stop).",
        afternoon: "13:30 — clifftop check-in. Pool day; nothing else scheduled.",
        evening: "19:00 — dinner at Sundara, Four Seasons Jimbaran, candles in the sand.",
        meals: "Breakfast in-villa · dinner at Sundara",
        pacingTag: "transit",
      },
      {
        dayNumber: 5,
        dayTitle: "The Cliffs of Uluwatu",
        destinationId: bali.id,
        hotelId: uluwatuHotel.id,
        activityIds: uluwatuActIds.slice(0, 2),
        morning: "07:30 — surf lesson at Padang Padang with a private instructor.",
        afternoon: "13:00 — in-villa lunch · siesta through the mid-day heat.",
        evening: "17:30 — sunset Kecak fire dance at Uluwatu Temple, then dinner at Single Fin.",
        meals: "Breakfast in-villa · dinner at Single Fin",
        pacingTag: "immersion",
      },
      {
        dayNumber: 6,
        dayTitle: "The Slow Goodbye",
        destinationId: bali.id,
        hotelId: uluwatuHotel.id,
        activityIds: [],
        morning: "08:30 — long breakfast on the cliff edge.",
        afternoon: "12:30 — check-out, transfer to Denpasar (~35 min) for evening flight.",
        evening: "Onward flight home.",
        meals: "Breakfast in-villa",
        pacingTag: "departure",
      },
    ],
    signatureMoments: [
      {
        stay: ubudHotel.name,
        moment: "Anniversary dinner served in the rice paddies, candle-lit",
        why: "Coincides with their anniversary mid-trip — the storyline-defining memory.",
      },
      {
        stay: uluwatuHotel.name,
        moment: "Kecak fire dance + dinner at Single Fin at sunset",
        why: "The cliffs at last light. A goodbye that stays with them.",
      },
    ],
    preDepartureChecklist: [
      "Passport valid for at least 6 months past return date",
      "Bali visa-on-arrival (paid in USD or IDR on arrival, $35)",
      "Reef-safe sunscreen — recommended over commercial brands",
      "Sarong required for temple visits (provided by the hotel)",
      "Mid-March in Bali: warm, occasional afternoon showers — pack a light layer",
    ],
    flightSuggestions: [
      {
        leg: "Bangalore → Denpasar",
        carrier: "AirAsia",
        flightNumber: "I5-1771",
        depart: "23:50",
        arrive: "07:15+1",
        durationHrs: 5.5,
        note: "Red-eye via KUL — least jet lag, lands in time for hotel check-in.",
      },
      {
        leg: "Denpasar → Bangalore",
        carrier: "Singapore Airlines",
        flightNumber: "SQ-947 / SQ-526",
        depart: "21:25",
        arrive: "07:40+1",
        durationHrs: 11.0,
        note: "Single short layover at SIN; preferred for honeymoon comfort.",
      },
    ],
  });

  // ─── Itinerary 2: Andaman family ──────────────────────────────────────
  const lead2 = await ensureLead({
    contactName: "Karthik Iyer",
    email: "karthik.iyer@example.com",
    phone: "+91 99450 22222",
    city: "Chennai",
    destinationInterest: "Andaman",
    budgetRange: "premium",
    pax: { adults: 2, children: 2 },
    notes: "Family of four with kids aged 9 and 12. Loves snorkelling.",
    ownerEmail: "salesmgr@redletter.test",
  });
  await createItinerary({
    leadId: lead2.id,
    tripId: "WFT-2604002",
    title: "Andaman — Of Sand and Sea",
    subtitle: "Five days in the Bay of Bengal, with Havelock at the heart of it.",
    narrative:
      "Your journey begins in Port Blair, where colonial history meets the sea breeze, before the speedboat carries you to Havelock. For three nights the family bookends each day with the tide — snorkelling at Elephant Beach by 9 a.m., a slow lunch as the heat thickens, the long late-afternoon walk at Radhanagar with the kids racing the shadow line.\n\nWayFind handles the ferry permits, the private guide for the kids, the operator at Vijaynagar's reef. Your family arrives wide-eyed, leaves sun-tanned, and remembers it as the trip that taught them what 'island time' actually means.",
    brief:
      "Family of 4 (kids 9 and 12), 5 days Andaman in mid-April. Snorkelling-focused. Premium hotels.",
    departureDate: new Date("2026-04-15"),
    destinationIds: [andaman.id],
    days: [
      {
        dayNumber: 1,
        dayTitle: "Landfall at Port Blair",
        destinationId: andaman.id,
        hotelId: portBlairHotel.id,
        activityIds: portBlairActIds.slice(0, 1),
        morning: "11:30 — land at Port Blair (IXZ). Transfer to hotel.",
        afternoon: "14:30 — pool time. The kids need to land slowly.",
        evening: "17:30 — sunset at Cellular Jail's Light & Sound Show.",
        meals: "Late lunch + dinner at the hotel",
        pacingTag: "arrival",
      },
      {
        dayNumber: 2,
        dayTitle: "Across to Havelock",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: [],
        morning: "07:30 — early breakfast, jetty by 08:30. Makruzz Premium ferry to Havelock (~90 min).",
        afternoon: "13:00 — check-in. The kids in the pool, parents on the porch.",
        evening: "18:30 — sunset stroll at the resort beach.",
        meals: "Breakfast at hotel · all-day dining in Havelock",
        pacingTag: "transit",
      },
      {
        dayNumber: 3,
        dayTitle: "Of Reef and Sand",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: havelockActIds.slice(0, 2),
        morning: "08:30 — snorkelling trip to Elephant Beach with a kid-friendly instructor.",
        afternoon: "13:30 — beach lunch, siesta through the heat.",
        evening: "16:30 — Radhanagar Beach for sunset (Asia's #1 beach in 2004 — still earns it).",
        meals: "Breakfast · beach lunch · dinner at hotel",
        pacingTag: "hero",
      },
      {
        dayNumber: 4,
        dayTitle: "The Lighthouse Day",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: havelockActIds.slice(2, 4),
        morning: "08:00 — Kalapathar beach (the quieter side).",
        afternoon: "13:00 — long lunch, an afternoon free.",
        evening: "19:00 — bioluminescent kayak tour (weather permitting — confirm 24h ahead).",
        meals: "Breakfast · in-house lunch · dinner at hotel",
        pacingTag: "recovery",
      },
      {
        dayNumber: 5,
        dayTitle: "Back to the Mainland",
        destinationId: andaman.id,
        hotelId: portBlairHotel.id,
        activityIds: [],
        morning: "08:30 — Green Ocean ferry Havelock → Port Blair.",
        afternoon: "Direct transfer to airport for afternoon flight.",
        evening: "Onward flight home.",
        meals: "Breakfast on the ferry",
        pacingTag: "departure",
      },
    ],
    signatureMoments: [
      {
        stay: havelockHotel.name,
        moment: "Snorkelling at Elephant Beach with the kids and a private boatman",
        why: "The 'this is why we came' moment — gentle reef, easy kid water, photographers ready.",
      },
    ],
    preDepartureChecklist: [
      "Inner Line Permit (issued on arrival at IXZ, free)",
      "Photo ID for every traveller (children too)",
      "Reef-safe sunscreen — required for marine zones",
      "Light cotton + a windbreaker for the ferry deck",
      "Cash: Andaman ATMs are limited outside Port Blair",
    ],
    flightSuggestions: [
      {
        leg: "Chennai → Port Blair",
        carrier: "IndiGo",
        flightNumber: "6E-2073",
        depart: "08:15",
        arrive: "10:35",
        durationHrs: 2.3,
        note: "Direct. Arrive before mid-day heat for the airport transfer.",
      },
      {
        leg: "Port Blair → Chennai",
        carrier: "IndiGo",
        flightNumber: "6E-2074",
        depart: "13:55",
        arrive: "16:20",
        durationHrs: 2.4,
        note: "Direct. Allows time for the morning ferry from Havelock.",
      },
    ],
  });

  // ─── Itinerary 3: Combined two-island trip ─────────────────────────────
  const lead3 = await ensureLead({
    contactName: "Anjali Khanna",
    email: "anjali.khanna@example.com",
    phone: "+91 98201 33333",
    city: "Mumbai",
    destinationInterest: "Bali + Andaman",
    budgetRange: "luxury",
    pax: { adults: 2, children: 1 },
    notes:
      "Anjali + spouse + 8yo daughter. Wants two distinct islands in one trip. Vegetarian.",
    ownerEmail: "sales@redletter.test",
  });
  await createItinerary({
    leadId: lead3.id,
    tripId: "WFT-2605003",
    title: "Two Islands, One Journey — Bali into Andaman",
    subtitle: "Nine days across two seas; rice paddies, cliffs, and turquoise reefs.",
    narrative:
      "You begin in Ubud, where days are paced by the temple bells. After four nights — water blessings, long quiet lunches, your daughter chasing fireflies in the rice paddies — you fly home for a single night before the second leg. Port Blair lands you in the Andamans; a fast ferry then carries you to Havelock. Three nights at the reef: snorkelling, the long pull of Radhanagar at sunset, the bioluminescent water on a clear night. WayFind threads the entire ten-day arc — the ferry tickets, the permits, the children's instructors, the in-villa chef.",
    brief:
      "Multi-gen family of 3 (8yo daughter), 9 days, Bali + Andaman, luxury. Vegetarian. May 2026.",
    departureDate: new Date("2026-05-10"),
    destinationIds: [bali.id, andaman.id],
    days: [
      {
        dayNumber: 1,
        dayTitle: "Landing in Ubud",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: [],
        morning: "Land at Denpasar; private SUV transfer.",
        afternoon: "14:00 — Sayan check-in. Pool, slow welcome.",
        evening: "19:30 — dinner at the property; early night.",
        meals: "Dinner in-villa",
        pacingTag: "arrival",
      },
      {
        dayNumber: 2,
        dayTitle: "Tegalalang Mornings",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: ubudActIds.slice(0, 2),
        morning: "07:00 — Tegalalang rice paddies (with a guide gentle on the 8yo).",
        afternoon: "13:30 — long lunch at Hujan Locale.",
        evening: "18:00 — Tirta Empul holy-water blessing.",
        meals: "Breakfast · lunch at Hujan Locale",
        pacingTag: "immersion",
      },
      {
        dayNumber: 3,
        dayTitle: "A Day for the Daughter",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: ubudActIds.slice(2, 4),
        morning: "08:30 — Bali Bird Park (with cassowary and rainbow lorikeets — daughter approved).",
        afternoon: "13:00 — in-villa lunch.",
        evening: "18:30 — fireflies in the rice paddies; in-villa Indonesian dinner.",
        meals: "Breakfast · in-villa lunch · in-villa dinner",
        pacingTag: "hero",
      },
      {
        dayNumber: 4,
        dayTitle: "Slow Day in Sayan",
        destinationId: bali.id,
        hotelId: ubudHotel.id,
        activityIds: [],
        morning: "10:00 — yoga + spa at the property.",
        afternoon: "13:00 — pool, slow lunch.",
        evening: "19:00 — dinner at Locavore NXT.",
        meals: "Breakfast · dinner at Locavore",
        pacingTag: "recovery",
      },
      {
        dayNumber: 5,
        dayTitle: "Bali → Andaman",
        destinationId: andaman.id,
        hotelId: portBlairHotel.id,
        activityIds: [],
        morning: "Check-out 09:00. Transfer to DPS for overnight flight via SIN or KUL.",
        afternoon: "Arrive Mumbai morning; private airport transfer for the IXZ leg.",
        evening: "Land at Port Blair. Hotel transfer + early dinner.",
        meals: "Light meals in transit",
        pacingTag: "transit",
        notes:
          "Heaviest transit day. Keep light — pool, quiet dinner at the Port Blair hotel.",
      },
      {
        dayNumber: 6,
        dayTitle: "Across to Havelock",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: [],
        morning: "07:30 — Makruzz Premium ferry to Havelock (~90 min).",
        afternoon: "13:00 — check-in. Pool. Daughter to the kids' beach corner.",
        evening: "18:30 — sunset stroll at the resort beach.",
        meals: "Breakfast · all-day Havelock dining",
        pacingTag: "transit",
      },
      {
        dayNumber: 7,
        dayTitle: "Elephant Beach Reef",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: havelockActIds.slice(0, 2),
        morning: "08:30 — snorkelling at Elephant Beach with a child-trained instructor.",
        afternoon: "13:30 — beach lunch + siesta.",
        evening: "16:30 — Radhanagar Beach at sunset.",
        meals: "Breakfast · beach lunch · dinner at hotel",
        pacingTag: "hero",
      },
      {
        dayNumber: 8,
        dayTitle: "Of Lighthouses and Bioluminescence",
        destinationId: andaman.id,
        hotelId: havelockHotel.id,
        activityIds: havelockActIds.slice(2, 4),
        morning: "08:00 — Kalapathar beach walk.",
        afternoon: "13:30 — long lunch, free afternoon.",
        evening: "19:30 — bioluminescent kayak tour (subject to lunar visibility).",
        meals: "Breakfast · in-house lunch · dinner at hotel",
        pacingTag: "recovery",
      },
      {
        dayNumber: 9,
        dayTitle: "Home",
        destinationId: andaman.id,
        hotelId: portBlairHotel.id,
        activityIds: [],
        morning: "08:00 — Green Ocean ferry back to Port Blair.",
        afternoon: "Direct transfer to IXZ for afternoon flight home.",
        evening: "Onward flight.",
        meals: "Breakfast on the ferry",
        pacingTag: "departure",
      },
    ],
    signatureMoments: [
      {
        stay: ubudHotel.name,
        moment: "Fireflies in the rice paddies, in-villa Indonesian dinner",
        why: "The 8-year-old will remember this for life. Set up by the property at no extra cost.",
      },
      {
        stay: havelockHotel.name,
        moment: "Snorkelling at Elephant Beach, kid in her own first reef",
        why: "Hero day of the Andaman leg; arranged with a child-trained instructor.",
      },
    ],
    preDepartureChecklist: [
      "Passport valid for 6+ months past return (for the Bali leg)",
      "Bali visa-on-arrival ($35, USD or IDR)",
      "Andaman Inner Line Permit (on arrival at IXZ, free)",
      "Reef-safe sunscreen for both legs",
      "Sarong required for Bali temple visits (provided by hotel)",
      "Daughter's photo ID for the Andaman ferry",
      "Cash: limited ATMs outside Ubud / Port Blair",
    ],
    flightSuggestions: [
      {
        leg: "Mumbai → Denpasar",
        carrier: "Vistara",
        flightNumber: "UK-1141",
        depart: "23:30",
        arrive: "07:00+1",
        durationHrs: 6.5,
        note: "Red-eye direct; lands in time for hotel check-in.",
      },
      {
        leg: "Denpasar → Mumbai",
        carrier: "Vistara",
        flightNumber: "UK-1142",
        depart: "21:00",
        arrive: "01:30+1",
        durationHrs: 6.5,
        note: "Direct return; transfer in Mumbai to onward IXZ leg next morning.",
      },
      {
        leg: "Mumbai → Port Blair",
        carrier: "IndiGo",
        flightNumber: "6E-2143",
        depart: "07:55",
        arrive: "12:05",
        durationHrs: 4.2,
        note: "Single hop via Chennai.",
      },
      {
        leg: "Port Blair → Mumbai",
        carrier: "IndiGo",
        flightNumber: "6E-2074 / 6E-587",
        depart: "13:55",
        arrive: "20:00",
        durationHrs: 6.1,
        note: "Returns via Chennai.",
      },
    ],
  });

  console.log("✓ Pre-generated itineraries seeded:");
  console.log("  WFT-2603001 · An Island Honeymoon — Ubud & Uluwatu");
  console.log("  WFT-2604002 · Andaman — Of Sand and Sea");
  console.log("  WFT-2605003 · Two Islands, One Journey — Bali into Andaman");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => p.$disconnect());
