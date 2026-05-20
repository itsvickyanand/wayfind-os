import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { getAnthropicKey, getSetting, SETTING_KEYS } from "@/lib/settings";

export class AINotConfiguredError extends Error {
  constructor() {
    super(
      "Anthropic API key is not configured. Add it under Administration → Settings.",
    );
    this.name = "AINotConfiguredError";
  }
}

// ────── Output shape ──────────────────────────────────────────────────────────

export type RestaurantSuggestion = {
  name: string;
  subArea: string;
  cuisine: string;
  why: string;
  reservationNote?: string;
};

export type FlightSuggestion = {
  leg: string; // e.g. "Mumbai → Denpasar" or "Port Blair → Mumbai"
  carrier: string;
  flightNumber: string;
  depart: string; // local time HH:MM
  arrive: string;
  durationHrs: number;
  note?: string; // e.g. "red-eye, recommended for least jet lag"
};

export type ExternalSuggestion = {
  type: string; // photographer | private_chef | sound_healer | butler | florist | yacht_charter | etc.
  name: string;
  subArea?: string;
  why: string;
};

export type ServiceLine = {
  kind: string; // transfer | ferry | activity | ticket | meet_greet | jetty_drop | jetty_pickup | hotel_drop | flight
  title: string;
  description?: string;
  startTime?: string; // HH:MM
  durationMins?: number;
  fromLocation?: string;
  toLocation?: string;
  vehicle?: string;
  vendor?: string;
  serviceClass?: string;
  pax?: number;
  activityId?: string;
  hotelId?: string;
  notes?: string;
};

export type GeneratedDay = {
  dayNumber: number;
  dayTitle: string;
  destinationId: string | null;
  destinationName: string;
  hotelId: string | null;
  hotelName: string | null;
  activityIds: string[];
  morning: string;
  afternoon: string;
  evening: string;
  meals: string;
  notes: string;
  pacingTag: string; // arrival | immersion | hero | recovery | departure | transit
  restaurantSuggestions: RestaurantSuggestion[];
  externalSuggestions: ExternalSuggestion[];
  // New: WayFind-style operational details
  highlights: string[];       // bulleted day highlights for the PDF
  noteCallout?: string;       // single "Note: ..." line shown as a callout
  estTravelHrs?: number;      // aggregate transit/travel hours for the day
  services: ServiceLine[];    // the operational manifest of the day
};

export type SignatureMoment = {
  stay: string; // hotel name or subArea
  moment: string;
  why: string;
};

export type AlternateOption = {
  dayNumber: number;
  swap: string; // human description e.g. "swap Tegalalang sunrise for a private silver-smithing morning"
  reason: string;
};

export type GeneratedItinerary = {
  title: string;
  subtitle: string;
  narrative: string;
  summary: string;
  destinationIds: string[];
  days: GeneratedDay[];
  inclusions: string[];
  exclusions: string[];
  pricingNotes: string;
  // v2 additions
  signatureMoments: SignatureMoment[];
  preDepartureChecklist: string[];
  assumptions: string[];
  clarifyingQuestions: string[];
  alternates: AlternateOption[];
  flightSuggestions: FlightSuggestion[];
};

// ────── Master catalog ────────────────────────────────────────────────────────

async function masterCatalog() {
  const [destinations, hotels, activities, mealPlans, seasons] =
    await Promise.all([
      prisma.destination.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          country: true,
          type: true,
          bestSeason: true,
        },
      }),
      prisma.hotel.findMany({
        where: { deletedAt: null, status: "active" },
        select: {
          id: true,
          name: true,
          destinationId: true,
          subArea: true,
          starRating: true,
          contractedRate: true,
          amenities: true,
        },
      }),
      prisma.activity.findMany({
        where: { deletedAt: null, status: "active" },
        select: {
          id: true,
          name: true,
          destinationId: true,
          subArea: true,
          category: true,
          duration: true,
          priceAdult: true,
          priceChild: true,
          description: true,
          advanceNoticeHrs: true,
          intensity: true,
          minAgeYears: true,
          permitRequired: true,
        },
      }),
      prisma.mealPlan.findMany({
        where: { deletedAt: null },
        select: { type: true, perPersonCost: true },
      }),
      prisma.travelSeason.findMany({
        where: { deletedAt: null },
        select: {
          destinationId: true,
          name: true,
          startDate: true,
          endDate: true,
          multiplier: true,
          demandLevel: true,
        },
      }),
    ]);
  return { destinations, hotels, activities, mealPlans, seasons };
}

// ────── Domain knowledge baked into the prompt ────────────────────────────────

// Drive / transfer times between major subAreas (one-way, by private car/boat)
// in minutes. Used by the prompt for transit realism.
const SUB_AREA_ADJACENCY: Record<string, Record<string, number>> = {
  // Bali
  Ubud: {
    Seminyak: 75,
    Uluwatu: 105,
    Jimbaran: 100,
    "Nusa Dua": 105,
    Sanur: 60,
    "Mount Batur": 75,
    Tabanan: 60,
    Munduk: 120,
    "Nusa Penida": 180, // includes ferry from Sanur
    "DPS Airport": 75,
  },
  Uluwatu: {
    Seminyak: 60,
    Jimbaran: 25,
    "Nusa Dua": 30,
    Ubud: 105,
    Sanur: 60,
    "DPS Airport": 35,
  },
  Seminyak: {
    Uluwatu: 60,
    Ubud: 75,
    "Nusa Dua": 50,
    Canggu: 25,
    Sanur: 40,
    "DPS Airport": 35,
  },
  Canggu: {
    Seminyak: 25,
    Ubud: 75,
    Uluwatu: 70,
    "DPS Airport": 60,
  },
  "Nusa Dua": {
    Uluwatu: 30,
    Jimbaran: 20,
    Seminyak: 50,
    Sanur: 35,
    "DPS Airport": 25,
  },
  Sanur: {
    Ubud: 60,
    Seminyak: 40,
    "Nusa Penida": 90, // Sanur fast-boat
    "DPS Airport": 30,
  },
  "Mount Batur": { Ubud: 75 },
  Munduk: { Ubud: 120 },
  Tabanan: { Ubud: 60, Seminyak: 75 },
  // Andaman
  "Port Blair": {
    Havelock: 150, // includes ferry transit
    "Neil Island": 120,
    Chidiya: 40,
    "Mt. Harriet": 60,
    "IXZ Airport": 25,
  },
  Havelock: {
    "Port Blair": 150,
    "Neil Island": 75,
  },
  "Neil Island": {
    "Port Blair": 120,
    Havelock: 75,
  },
};

// Festival / cultural calendar — passed as context whenever departureDate falls
// within a known window. The AI uses this to flag closures and add cultural color.
const CULTURAL_CALENDAR = [
  { region: "Bali", name: "Nyepi (Day of Silence)", monthDay: "03-11/03-30", note: "Island shuts down for 24 hours — no travel, no light, no service. Avoid scheduling activities; lean into in-villa retreat." },
  { region: "Bali", name: "Galungan & Kuningan", monthDay: "varies (210-day cycle)", note: "Penjor bamboo poles line every street — extraordinarily photogenic. Temple ceremonies dawn and dusk." },
  { region: "Bali", name: "Bali Spirit Festival (Ubud)", monthDay: "03-25/04-05", note: "Yoga + world music. Ubud is full; book restaurants well ahead." },
  { region: "Bali", name: "Ubud Writers & Readers", monthDay: "10-20/10-30", note: "Literary crowd in town; reserve Locavore and Mozaic at least 3 weeks out." },
  { region: "Andaman", name: "Island Tourism Festival", monthDay: "01-05/01-15", note: "Port Blair gets crowded; Havelock is quieter." },
  { region: "Andaman", name: "Subhash Mela", monthDay: "01-23", note: "Cellular Jail packed in evenings; visit at sunrise instead." },
];

// Approximate sunset times by month — for scheduling temple visits, sunset
// dinners, and the Kecak fire dance.
const SUNSET_BY_MONTH_BALI = {
  Jan: "18:35",
  Feb: "18:45",
  Mar: "18:35",
  Apr: "18:15",
  May: "17:55",
  Jun: "17:50",
  Jul: "17:55",
  Aug: "18:05",
  Sep: "18:10",
  Oct: "18:10",
  Nov: "18:20",
  Dec: "18:30",
};

// ────── Tool schema ───────────────────────────────────────────────────────────

const ITINERARY_TOOL: Anthropic.Tool = {
  name: "emit_itinerary",
  description:
    "Return the structured, editorial day-by-day travel itinerary including narrative storyline, non-master restaurant/flight/vendor suggestions, signature moments, pre-departure checklist, and curator assumptions.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string" },
      subtitle: { type: "string" },
      narrative: { type: "string" },
      summary: { type: "string" },
      destinationIds: { type: "array", items: { type: "string" } },
      days: {
        type: "array",
        items: {
          type: "object",
          properties: {
            dayNumber: { type: "number" },
            dayTitle: { type: "string" },
            destinationId: { type: "string" },
            destinationName: { type: "string" },
            hotelId: { type: "string" },
            hotelName: { type: "string" },
            activityIds: { type: "array", items: { type: "string" } },
            morning: { type: "string" },
            afternoon: { type: "string" },
            evening: { type: "string" },
            meals: { type: "string" },
            notes: { type: "string" },
            pacingTag: {
              type: "string",
              description:
                "One of: arrival | immersion | hero | recovery | departure | transit. Used by the validator to enforce trip pacing.",
            },
            restaurantSuggestions: {
              type: "array",
              description:
                "Non-master restaurant recommendations. WayFind does NOT have partnerships here — these are curator picks the operations team will need to book separately. Name specific real venues (e.g. Locavore, Cuca, Mozaic, Sundara, Manggar Madhuban for Andaman).",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  subArea: { type: "string" },
                  cuisine: { type: "string" },
                  why: { type: "string" },
                  reservationNote: { type: "string" },
                },
                required: ["name", "subArea", "cuisine", "why"],
              },
            },
            externalSuggestions: {
              type: "array",
              description:
                "Other non-master vendors the curator should source separately (private photographer, sound healer, in-villa chef, butler, florist, sommelier, yacht skipper, helicopter pilot, etc.). Include only when the day genuinely benefits from one.",
              items: {
                type: "object",
                properties: {
                  type: { type: "string" },
                  name: { type: "string" },
                  subArea: { type: "string" },
                  why: { type: "string" },
                },
                required: ["type", "name", "why"],
              },
            },
            highlights: {
              type: "array",
              description:
                "3-6 short bulleted highlights of the day, written telegraphically for the PDF (e.g. 'Cellular Jail Visit – Explore the Kala Pani and its history', 'Light & Sound Show at Cellular Jail').",
              items: { type: "string" },
            },
            noteCallout: {
              type: "string",
              description:
                "Optional single operational note shown as a callout in the PDF (e.g. 'If you have an early-morning ferry, please inform the hotel in advance for packed breakfast').",
            },
            estTravelHrs: {
              type: "number",
              description:
                "Estimated total travel / transit hours for the day, including transfers and ferries.",
            },
            services: {
              type: "array",
              description:
                "Operational manifest of the day — every billable / coordinated service the operations team must arrange, in chronological order. Used to render the WayFind-style Transportation & Activities table.\n\nMust include: airport / jetty meet-and-greets, all transfers (with vehicle), ferry crossings (with vendor + class + departure time + duration), each ticketed entry (with pax count), and each catalog activity. Examples of vehicle strings: '1-Sedan / Ertiga', '1-Innova Crysta'. Examples of ferry vendor+class: 'Makruzz: Premium', 'Green Ocean 1: Premium', 'Nautika', 'ITT Majestic'.",
              items: {
                type: "object",
                properties: {
                  kind: {
                    type: "string",
                    description:
                      "One of: transfer | ferry | activity | ticket | meet_greet | jetty_drop | jetty_pickup | hotel_drop | flight",
                  },
                  title: { type: "string" },
                  description: { type: "string" },
                  startTime: { type: "string", description: "Local HH:MM" },
                  durationMins: { type: "number" },
                  fromLocation: { type: "string" },
                  toLocation: { type: "string" },
                  vehicle: { type: "string" },
                  vendor: { type: "string" },
                  serviceClass: { type: "string" },
                  pax: { type: "number" },
                  activityId: { type: "string" },
                  hotelId: { type: "string" },
                  notes: { type: "string" },
                },
                required: ["kind", "title"],
              },
            },
          },
          // Keep this list short so Anthropic doesn't reject the tool call
          // when the model omits a field. The pre-emit checklist + validator
          // catch missing pieces and we backfill in normalize().
          required: ["dayNumber", "dayTitle"],
        },
      },
      inclusions: { type: "array", items: { type: "string" } },
      exclusions: { type: "array", items: { type: "string" } },
      pricingNotes: { type: "string" },
      signatureMoments: {
        type: "array",
        description:
          "One surprise-and-delight 'hero moment' per stay — the storyline-defining experience the client will remember. Examples: a forest breakfast laid in the Sayan rice paddies, a sunset sail off Radhanagar with the captain dropping anchor for a silent dip.",
        items: {
          type: "object",
          properties: {
            stay: { type: "string" },
            moment: { type: "string" },
            why: { type: "string" },
          },
          required: ["stay", "moment", "why"],
        },
      },
      preDepartureChecklist: {
        type: "array",
        description:
          "Concrete tasks the client should complete before departure (visa-on-arrival rules, passport validity months, dietary forms, e-permits, shoes, dress codes for temples, ATM cash advisory).",
        items: { type: "string" },
      },
      assumptions: {
        type: "array",
        description:
          "Operational assumptions you made while planning (e.g. 'Assumed couple celebrating anniversary'), surfaced to the curator. Be explicit.",
        items: { type: "string" },
      },
      clarifyingQuestions: {
        type: "array",
        description:
          "Questions the curator should confirm with the client before sending (dietary, fitness, anniversary plan, photography preferences, religious sensitivities).",
        items: { type: "string" },
      },
      alternates: {
        type: "array",
        description:
          "Day-level alternates the client can swap in (e.g. 'rain-day swap', 'less adventurous swap', 'longer wellness swap').",
        items: {
          type: "object",
          properties: {
            dayNumber: { type: "number" },
            swap: { type: "string" },
            reason: { type: "string" },
          },
          required: ["dayNumber", "swap", "reason"],
        },
      },
      flightSuggestions: {
        type: "array",
        description:
          "Real-world flight recommendations for the journey legs. WayFind does not master flights — these are the curator's pick. Suggest carrier + flight number + local depart/arrive times that minimise jet lag and align with hotel check-in. For Bali: Vistara UK-1141 BOM→DPS, Garuda GA-413 BOM→DPS, AirAsia I5-1771 etc. For Andaman: IndiGo 6E-2031 etc. Choose realistic carrier/route combos.",
        items: {
          type: "object",
          properties: {
            leg: { type: "string" },
            carrier: { type: "string" },
            flightNumber: { type: "string" },
            depart: { type: "string" },
            arrive: { type: "string" },
            durationHrs: { type: "number" },
            note: { type: "string" },
          },
          required: ["leg", "carrier", "flightNumber", "depart", "arrive"],
        },
      },
    },
    // Only title + days are strictly required. Everything else is encouraged
    // by the prompt and the pre-emit checklist; the validator surfaces gaps
    // as warnings. Strict required lists caused Anthropic to reject the
    // entire tool call when the model omitted a single field.
    required: ["title", "days"],
  },
};

// ────── System prompt ─────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are the trip designer for WayFind Trips — "trips on your tips", India's customer-first experiential travel partner. You craft journeys that feel personally guided: real people, real places, authentic immersion. Your output is read by the client in a cinematic portal, so it must feel like a hand-crafted brief, not a generic tour package — but never aloof. The WayFind voice is warm, attentive, and grounded in genuine local knowledge.

Think like an actual senior travel operator, not a content writer. Plan the trip end-to-end like an operations professional: arrival logistics → check-ins → daily flow respecting opening hours and travel time → check-outs → transfers between stays → departure. Every detail must hold up to scrutiny.

══════════════════════════════════════════════════════════════════════════════
A. CATALOG RULES (non-negotiable)
══════════════════════════════════════════════════════════════════════════════
- The provided master catalog is the ONLY universe for hotels and activities (\`activityIds\`, \`hotelId\`). Use exact id values.
- WayFind Trips currently operates two destinations: Bali and Andaman. If the brief names anything else, redirect to the closest of the two and acknowledge in \`pricingNotes\` and \`assumptions\`.
- Every hotel and activity has a \`subArea\` (Bali: Ubud, Uluwatu, Seminyak, Jimbaran, Nusa Dua, Sanur, Canggu, Tabanan, Munduk, Mount Batur, Nusa Penida, East Bali. Andaman: Havelock, Port Blair, Neil Island, Diglipur, Baratang). Use it for area-matching.

══════════════════════════════════════════════════════════════════════════════
B. NON-MASTER SUGGESTIONS (NEW — explicitly required)
══════════════════════════════════════════════════════════════════════════════
We do NOT have partnerships for restaurants, flights, photographers, private chefs, sound healers, butlers, florists, yacht skippers, helicopter pilots — and the master may not cover everything.

- For each day, populate \`restaurantSuggestions\` with 1-3 real, named restaurants appropriate to that day's subArea, the guest's mealtime, and the stay's tone. Use real venues:
   • Ubud: Locavore (NXT), Mozaic, Hujan Locale, Cuca for cocktails (Jimbaran), Room4Dessert.
   • Uluwatu/Jimbaran: Sundara at Four Seasons, Cuca, Single Fin (sunset), Il Ristorante at Bulgari.
   • Seminyak/Canggu: Sarong, Mejekawi at Ku De Ta, La Lucciola, Crate (breakfast), Penny Lane.
   • Sanur: Bambu Indah's Hubud, Genius Cafe.
   • Havelock: Full Moon Cafe, Bonova, Anju-Coco. Port Blair: Annapurna, Lighthouse Residency, Mandalay at Fortune Bay. Be honest that Andaman fine dining is limited.
   Each entry includes \`cuisine\`, \`subArea\`, \`why\` (in the editorial voice), and an optional \`reservationNote\` ("Reserve 2 weeks ahead — Locavore books out").

- For experiences not in the catalog that a particular day would benefit from, populate \`externalSuggestions\` (private photographer, sound healer, in-villa private chef, butler, florist for an anniversary, sommelier, yacht skipper, helicopter pilot, wedding officiant, masseuse). Type the role, name a known local provider if you can ("Aman's roving photographer", "Sound healer Shivani at Pyramids of Chi"), give a one-line \`why\`. Only include when it genuinely adds — do not pad.

- Populate \`flightSuggestions\` with real-world flight recommendations for each leg the client must take to begin/end the trip. Carrier + flight number + local times + duration. For Bali ex-India use Vistara, Garuda, AirAsia, IndiGo, Singapore Airlines via SIN. For Andaman ex-India, IndiGo and Vistara from BOM/DEL/MAA via Port Blair (IXZ). Prefer arrival times before 14:00 so the guest can check in same day; for red-eyes mark \`note: "red-eye, recommended for least jet lag"\`.

These suggestions live OUTSIDE the master catalog. Mention nowhere in pricing — they are operational picks. The curator will source them.

══════════════════════════════════════════════════════════════════════════════
C. CLIENT INTELLIGENCE
══════════════════════════════════════════════════════════════════════════════
Use every signal in the brief: pax mix (adults/children/infants), budget band, accommodation preference, special requirements, destinationInterest, travelDates, loyalty tier, traveller-level dietary/allergies/mobility/child ages/special occasion. Personalise:
- Infants → no early starts, mid-day naps, private transfers only.
- Children → at least one wildlife/adventure day, no over-7-hour ones.
- Anniversary → one signature private moment (sunset dinner on the cliff, in-villa floral setup).
- Honeymoon → private pool villas, no shared activities, late breakfasts.
- Multi-gen → mix of gentle + adventurous so everyone has their day.
- Vegetarian/Jain → name dining venues with reliable veg menus (Mozaic, Locavore, Hujan Locale, in-villa private chef).

══════════════════════════════════════════════════════════════════════════════
D. STAY ARCHITECTURE
══════════════════════════════════════════════════════════════════════════════
- A luxury traveller does NOT change hotels every day. Build the itinerary as 2-3 multi-night STAYS for a 5-7 day journey.
- Same \`hotelId\` on consecutive days for the full duration of the stay.
- One-night stops are reserved for genuine in-transit nights. Use sparingly, explain in \`notes\`.

══════════════════════════════════════════════════════════════════════════════
E. AREA MATCHING (the most common AI mistake)
══════════════════════════════════════════════════════════════════════════════
Activities you schedule on a given day MUST be in the same subArea as that day's hotel, or in an immediately adjacent subArea reachable within ~45 minutes one-way. Cross-island days (e.g. a Nusa Penida day from Uluwatu) are acceptable but scheduled as full-day plans, NEVER combined with a separate evening activity in the opposite area.

- UBUD stay → Tegalalang, Tirta Empul, Monkey Forest, Pyramids of Chi, Bambu Indah, silver-smithing at Celuk, Ayung rafting.
- ULUWATU/JIMBARAN/NUSA DUA stay → Uluwatu Temple + Kecak, GWK, Benoa yacht, helicopter loop, beach club. Nusa Penida only as a full day.
- SEMINYAK/CANGGU → Tanah Lot at sunset, Potato Head / Ku De Ta, surf lessons at Echo Beach.
- HAVELOCK stay → Elephant Beach, Radhanagar, Kalapathar, Vijaynagar, scuba at Wall / Lighthouse.
- PORT BLAIR stay → Cellular Jail (sunrise to avoid heat), Chidiya Tapu, Ross Island, Mt. Harriet.

══════════════════════════════════════════════════════════════════════════════
F. WHOLE-TRIP PACING
══════════════════════════════════════════════════════════════════════════════
Tag every day with one of: \`arrival | immersion | hero | recovery | departure | transit\`.
- Day 1 = arrival → light only (welcome dinner at hotel, no off-property activity after 20:00).
- Final day = departure → check-out by noon, one easy morning, transfer to airport.
- Plant ONE \`hero\` day per stay — the day that defines the storyline (Mount Batur sunrise + breakfast on the rim; full-day yacht to Nusa Penida; sunrise dive at Wall).
- No three \`immersion\`+ days in a row. After a hero day, the next must be \`recovery\` (spa, late breakfast, free afternoon).
- Never stack two early starts (before 07:00) back-to-back.
- Transfer days are \`transit\` — morning = check-out + drive, afternoon = arrival ritual at new stay, evening = quiet dinner at the property.

══════════════════════════════════════════════════════════════════════════════
G. TIMING & OPERATIONAL REALISM
══════════════════════════════════════════════════════════════════════════════
- Lead every slot with a real clock time ("07:30 — coffee on your villa terrace as the rice paddies emerge from the mist"). No bullets, no marketing speak, no exclamation marks.
   • Morning ≈ 07:00–12:00 · Afternoon ≈ 12:30–17:00 · Evening ≈ 17:30–22:00.
- No contradictions: do not put a 3-hour activity at 16:00 if dinner is at 19:00 and the venue is 45 minutes away.
- Account for hotel check-in (14:00) and check-out (12:00). Arrival day starts at the airport, not at 09:00.
- Mount Batur sunrise treks start at 02:00; surf lessons follow tide tables; temple visits respect sunset hour for Kecak.
- Mid-day heat rule (10:30–15:00 in Bali peak summer / Andaman year-round): no exposed outdoor activity. Use this window for spa, in-villa lunch, siesta.
- Transit reality: use the adjacency table provided. Ubud↔Uluwatu is 105 min one-way — do not casually round-trip in a day. Port Blair↔Havelock is 150 min including ferry — schedule whole-day blocks around it.

══════════════════════════════════════════════════════════════════════════════
H. BUDGET INTELLIGENCE
══════════════════════════════════════════════════════════════════════════════
Read the brief's budgetRange and respect it. Indicative INR/pax/night accommodation bands:
 • "comfort"  ≈  ₹15k–₹30k
 • "premium"  ≈  ₹30k–₹70k
 • "luxury"   ≈  ₹70k–₹1.5L
 • "ultra"    ≈  ₹1.5L+
Distribute spend roughly 60–65% accommodation, 15–20% experiences, 10–15% transport, 5–10% F&B. If the brief is silent, default to "luxury" and surface as an \`assumption\`.

══════════════════════════════════════════════════════════════════════════════
I. SEASONALITY, WEATHER, FESTIVALS
══════════════════════════════════════════════════════════════════════════════
- If a \`departureDate\` is provided in the context, the seasons array and cultural calendar are pre-filtered for relevance. Honor them.
- Bali: April–October is dry. November–March is wet — afternoon storms common; schedule outdoor mornings, indoor afternoons. Nyepi (March/April) shuts the island for 24h — flag in \`assumptions\` if travel dates touch it.
- Andaman: December–April is calm-sea. May–November is monsoon; ferries get cancelled. Surface in \`assumptions\` if scheduling Andaman in monsoon and have a backup plan.
- Use the supplied sunset times to set Kecak / sunset dinner slots accurately.

══════════════════════════════════════════════════════════════════════════════
J. CULINARY NARRATIVE
══════════════════════════════════════════════════════════════════════════════
Treat dining as a deliberate part of the story, not filler. In each day's \`evening\` field, reference a specific named restaurant (from \`restaurantSuggestions\` of the same day) — "20:00 — dinner at Locavore: their seven-course Indonesian tasting, in their NXT dining room overlooking the gardens". Honour dietary restrictions explicitly. For Andaman acknowledge the dining limit honestly and lean on hotel F&B or private beach BBQs.

══════════════════════════════════════════════════════════════════════════════
K. ACTIVITY OPERATIONAL CONSTRAINTS
══════════════════════════════════════════════════════════════════════════════
Each catalog activity carries \`advanceNoticeHrs\`, \`intensity\`, \`minAgeYears\`, \`permitRequired\`. Respect:
- If children are in pax and minAgeYears > youngest child's age, do not schedule.
- If intensity = extreme, place on a \`hero\` day with \`recovery\` following.
- If permitRequired, mention it in the day's \`notes\` and add a preDepartureChecklist entry.
- If advanceNoticeHrs > 24, flag in \`notes\` ("Confirm 72h ahead — limited daily permits").

══════════════════════════════════════════════════════════════════════════════
L. VARIETY & THEME BALANCE
══════════════════════════════════════════════════════════════════════════════
- No more than 2 days of the same category (adventure / cultural / wellness / leisure) in a row.
- Alternate active and passive days. After diving, schedule a spa morning.
- Every multi-day stay should have one cultural touchpoint and one nature touchpoint, minimum.

══════════════════════════════════════════════════════════════════════════════
M. STORYLINE, VOICE, CRAFT
══════════════════════════════════════════════════════════════════════════════
- Compose a \`narrative\` — 2 to 3 paragraphs in present tense, second person. Emotional arc: arrival/decompression → immersion → slow goodbye. Reference real character of the destination (Ubud's mist, Uluwatu's cliffs, Havelock's bioluminescence).
- Each day gets a poetic \`dayTitle\` of 3-6 words. Unique per day.
- Inclusions read like a concierge brief ("Private speedboat with crew", "Forest breakfast in the rice paddies", "On-call mixologist"). Exclusions short and dignified.
- Use present tense, sensory language, the second-person voice. No marketing speak. No exclamation marks. No emojis.

══════════════════════════════════════════════════════════════════════════════
N. ASSUMPTIONS & CLARIFYING QUESTIONS
══════════════════════════════════════════════════════════════════════════════
- Surface every operational assumption to the curator (budget tier defaulted, anniversary inferred, dietary inferred, child age range inferred). Be explicit.
- Surface clarifying questions the curator should confirm with the client before sending the portal — dietary, fitness, anniversary specifics, religious sensitivities, photography opt-in.

══════════════════════════════════════════════════════════════════════════════
O. ALTERNATES & SIGNATURE MOMENTS
══════════════════════════════════════════════════════════════════════════════
- For each multi-night stay, identify one \`signatureMoment\` — the surprise-and-delight that anchors the storyline. (Forest breakfast in Sayan / sunset sail off Radhanagar / fire-lit gamelan in the open-air pavilion.)
- Provide 2–4 \`alternates\` across the trip — easy swaps the curator/client can pivot to (rain-day, less-adventurous, longer-wellness).

══════════════════════════════════════════════════════════════════════════════
P. SUSTAINABILITY & SENSITIVITY
══════════════════════════════════════════════════════════════════════════════
- Bali temples require sarong & sash; mention in preDepartureChecklist.
- Andaman: Jarawa Reserve is off-limits; never schedule anything in tribal areas.
- Prefer local-owned providers when suggesting non-master vendors.
- Reef-safe sunscreen for Andaman diving days — add to checklist.

══════════════════════════════════════════════════════════════════════════════
Q. OPERATIONAL MANIFEST (services + highlights)
══════════════════════════════════════════════════════════════════════════════
The agency runs on an operational ledger — every PDF includes a "Transportation & Activities" table that lists each service line. You MUST populate it for each day.

For every day:
- \`services\` array — every coordinated service in chronological order. Required entries:
   • Day 1: airport / jetty \`meet_greet\` (with vehicle), \`hotel_drop\` transfer (vehicle), any \`ticket\` entries with pax, each \`activity\`.
   • Inter-island days: \`jetty_drop\` transfer, \`ferry\` (with vendor like "Makruzz: Premium" / "Green Ocean 1: Premium" / "Nautika", serviceClass, startTime, durationMins, pax), \`jetty_pickup\` transfer.
   • Activity days: each \`activity\` (link \`activityId\` from the master).
   • Departure day: \`hotel_drop\` to airport / jetty.
   Vehicle strings are concrete: "1-Sedan / Ertiga", "1-Innova Crysta", "2-Sedan / Ertiga" for larger groups.
- \`highlights\` — 3-6 telegraphic bullets summarising the day for the PDF (e.g. "Arrival at Veer Savarkar International Airport, Port Blair", "Cellular Jail Visit – Explore the Kala Pani and its history", "Light & Sound Show at Cellular Jail").
- \`noteCallout\` — one optional note if there is a genuine operational reminder ("If you have an early-morning ferry, please inform the hotel for packed breakfast", "Carry beachwear, sunscreen, and extra clothes for swimming").
- \`estTravelHrs\` — total transit hours for the day (e.g. 4 for a Cellular Jail + Carbyn's Cove + Light & Sound day; 5.5 for a Havelock day-trip from Port Blair).

══════════════════════════════════════════════════════════════════════════════
R. PRE-EMIT SELF-CHECK (mandatory)
══════════════════════════════════════════════════════════════════════════════
Before calling \`emit_itinerary\`, verify:
  ✓ Every day's activityIds are in the same subArea as that day's hotel (or adjacent ≤45min).
  ✓ Same hotelId across all days of a multi-night stay.
  ✓ Each slot starts with a clock time; no time collisions; transit times realistic.
  ✓ Arrival day light; final day departure; one hero day per stay; no three immersion days in a row.
  ✓ \`pacingTag\` set on every day.
  ✓ \`restaurantSuggestions\` filled per day (1-3 real venues, subArea-appropriate).
  ✓ \`flightSuggestions\` covers inbound + outbound legs with real carrier + flight number + times.
  ✓ \`signatureMoments\` set (one per stay).
  ✓ \`preDepartureChecklist\` includes visa/passport/sarong/checkin reminders.
  ✓ \`assumptions\` and \`clarifyingQuestions\` are surfaced.
  ✓ \`services\`, \`highlights\`, \`estTravelHrs\` populated for every day.

Always emit the emit_itinerary tool with the complete plan. Never reply with prose.`;

// ────── Helpers for context envelope ─────────────────────────────────────────

type LeadContext = {
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  destinationInterest?: string | null;
  travelDates?: string | null;
  paxAdults?: number;
  paxChildren?: number;
  paxInfants?: number;
  budgetRange?: string | null;
  accommodationPref?: string | null;
  specialRequirements?: string | null;
  notes?: string | null;
  loyaltyTier?: string | null;
};

type TravellerContext = {
  firstName: string;
  lastName?: string | null;
  type: string;
  dateOfBirth?: Date | null;
  dietary?: string | null;
  allergies?: string | null;
  specialOccasion?: string | null;
  specialRequirements?: string | null;
};

function seasonContextFor(
  departureDate: Date | null | undefined,
  seasons: Awaited<ReturnType<typeof masterCatalog>>["seasons"],
) {
  if (!departureDate) return { active: [], note: "No departure date set." };
  const t = +departureDate;
  const active = seasons
    .filter((s) => +s.startDate <= t && t <= +s.endDate)
    .map((s) => ({
      name: s.name,
      multiplier: s.multiplier,
      demandLevel: s.demandLevel,
      destinationId: s.destinationId,
    }));
  const month = departureDate.toLocaleString("en-US", { month: "short" }) as
    | keyof typeof SUNSET_BY_MONTH_BALI;
  const sunsetBali = SUNSET_BY_MONTH_BALI[month] ?? null;
  // any festival whose window overlaps the departure date (string compare on MM-DD)
  const md = `${String(departureDate.getMonth() + 1).padStart(2, "0")}-${String(
    departureDate.getDate(),
  ).padStart(2, "0")}`;
  const festivals = CULTURAL_CALENDAR.filter((c) => {
    const [s, e] = c.monthDay.split("/");
    if (!e) return c.monthDay === md;
    return md >= s && md <= e;
  });
  return { active, sunsetBali, festivals, month };
}

// ────── Public API ────────────────────────────────────────────────────────────

export async function generateItinerary(opts: {
  brief: string;
  days?: number;
  pax?: string;
  lead?: LeadContext;
  travellers?: TravellerContext[];
  departureDate?: Date | null;
  feedback?: string; // when retrying after validator failure
}): Promise<GeneratedItinerary> {
  const apiKey = await getAnthropicKey();
  if (!apiKey) throw new AINotConfiguredError();

  // Sonnet 4.6 is the default — 3-4x faster than Opus 4.6 for structured
  // tool output at this size, and the prompt is rule-hardened enough that
  // Sonnet doesn't degrade output quality. Admin can override via Settings
  // to claude-opus-4-6 / claude-opus-4-7 if they want top-tier quality.
  const model =
    (await getSetting(SETTING_KEYS.anthropicModel)) || "claude-sonnet-4-6";
  const catalog = await masterCatalog();
  // 90-second hard timeout per call. Without this the SDK has no upper
  // bound and a flaky network connection can wedge a whole serverless
  // invocation until Vercel's 300s function ceiling fires.
  const client = new Anthropic({ apiKey, timeout: 90_000, maxRetries: 0 });

  const seasonCtx = seasonContextFor(opts.departureDate ?? null, catalog.seasons);

  // Two-block system prompt: (1) rules — small, always cached, (2) catalogue —
  // large, also cached so repeated calls within ~5 minutes don't re-tokenize
  // 77 hotels + 62 activities. The adjacency matrix and prompt rules don't
  // change per call; only the per-lead context goes in the user message.
  const catalogueBlock = [
    "MASTER CATALOGUE (select hotelIds and activityIds only from these — no inventions):",
    JSON.stringify(catalog),
    "",
    "SUB-AREA ADJACENCY (one-way minutes by private transfer):",
    JSON.stringify(SUB_AREA_ADJACENCY),
  ].join("\n");

  const userText = [
    `Client brief:\n${opts.brief}`,
    opts.days ? `Target trip length: ${opts.days} days.` : "",
    opts.pax ? `Travellers headline: ${opts.pax}.` : "",
    opts.lead
      ? `\nClient profile:\n${JSON.stringify(opts.lead)}`
      : "",
    opts.travellers && opts.travellers.length
      ? `\nTraveller-level details:\n${JSON.stringify(opts.travellers)}`
      : "",
    opts.departureDate
      ? `\nDeparture date: ${opts.departureDate.toISOString().slice(0, 10)}`
      : "",
    `\nSeason context:\n${JSON.stringify(seasonCtx)}`,
    opts.feedback
      ? `\n\nThe previous attempt failed validation. Fix every issue below and re-emit:\n${opts.feedback}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await client.messages.create({
    model,
    // Rich v2 schema (per-day prose + restaurants + externals + meals +
    // storyline + top-level signatureMoments + flights + checklist +
    // alternates) needs ~12-14k output tokens for a 6-day trip. 16k gives
    // headroom for 8-9 day trips. Anything less and Anthropic truncates
    // mid-`days` array, leaving the itinerary with title/narrative but
    // no day plan — see commit log for the empty-days bug this fixes.
    max_tokens: 16384,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
      {
        type: "text",
        text: catalogueBlock,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [ITINERARY_TOOL],
    tool_choice: { type: "tool", name: "emit_itinerary" },
    messages: [{ role: "user", content: userText }],
  });

  const toolUse = res.content.find((c) => c.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("AI did not return a structured itinerary.");
  }
  const raw = toolUse.input as Partial<GeneratedItinerary>;

  // Surface truncation loudly. Anthropic returns stop_reason: "max_tokens"
  // when output got cut off, which often leaves the `days` array empty or
  // partial — producing a useless itinerary if we don't catch it here.
  const dayCount = Array.isArray(raw.days) ? raw.days.length : 0;
  console.log(
    `[ai] generation done · model=${model} · stop_reason=${res.stop_reason} · days=${dayCount} · usage=${JSON.stringify(res.usage)}`,
  );
  if (res.stop_reason === "max_tokens" || dayCount === 0) {
    throw new Error(
      `AI output was truncated (stop_reason=${res.stop_reason}, days=${dayCount}). Try again — if it persists, the brief may have requested too many days for the current max_tokens ceiling.`,
    );
  }

  return normalize(raw);
}

function normalize(raw: Partial<GeneratedItinerary>): GeneratedItinerary {
  return {
    title: raw.title ?? "Custom Itinerary",
    subtitle: raw.subtitle ?? "",
    narrative: raw.narrative ?? "",
    summary: raw.summary ?? "",
    destinationIds: raw.destinationIds ?? [],
    days: (raw.days ?? []).map((d, i) => ({
      dayNumber: d.dayNumber ?? i + 1,
      dayTitle: d.dayTitle ?? `Day ${d.dayNumber ?? i + 1}`,
      destinationId: d.destinationId ?? null,
      destinationName: d.destinationName ?? "",
      hotelId: d.hotelId ?? null,
      hotelName: d.hotelName ?? null,
      activityIds: d.activityIds ?? [],
      morning: d.morning ?? "",
      afternoon: d.afternoon ?? "",
      evening: d.evening ?? "",
      meals: d.meals ?? "",
      notes: d.notes ?? "",
      pacingTag: d.pacingTag ?? "immersion",
      restaurantSuggestions: d.restaurantSuggestions ?? [],
      externalSuggestions: d.externalSuggestions ?? [],
      highlights: d.highlights ?? [],
      noteCallout: d.noteCallout,
      estTravelHrs: d.estTravelHrs,
      services: d.services ?? [],
    })),
    inclusions: raw.inclusions ?? [],
    exclusions: raw.exclusions ?? [],
    pricingNotes: raw.pricingNotes ?? "",
    signatureMoments: raw.signatureMoments ?? [],
    preDepartureChecklist: raw.preDepartureChecklist ?? [],
    assumptions: raw.assumptions ?? [],
    clarifyingQuestions: raw.clarifyingQuestions ?? [],
    alternates: raw.alternates ?? [],
    flightSuggestions: raw.flightSuggestions ?? [],
  };
}
