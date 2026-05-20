import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getPortalLeadId } from "@/lib/portal";
import { getBrand } from "@/lib/brand";
import {
  getPolicies,
  DEFAULT_INCLUSIONS,
  DEFAULT_EXCLUSIONS,
  renderPolicyBody,
} from "@/lib/policies";
import {
  ItineraryDoc,
  type ItineraryDocProps,
  type PdfService,
  type PdfDay,
  type PdfStay,
  type PdfTestimonial,
} from "@/lib/pdf-itinerary";

export const runtime = "nodejs";

type DayItems = {
  morning?: string;
  afternoon?: string;
  evening?: string;
  meals?: string;
  hotelName?: string;
  destinationName?: string;
};

function fmtDate(d: Date | null | undefined) {
  if (!d) return null;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmtLongDate(d: Date | null | undefined) {
  if (!d) return null;
  return d.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  // Auth: either a staff session, OR a portal session for the lead that owns
  // this itinerary. The portal "Authorise & Sign" action needs the same PDF.
  const user = await getSessionUser();
  if (!user) {
    const portalLead = await getPortalLeadId();
    if (!portalLead) return new NextResponse("Unauthorized", { status: 401 });
    const owning = await prisma.itinerary.findUnique({
      where: { id },
      select: { leadId: true },
    });
    if (!owning || owning.leadId !== portalLead) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const it = await prisma.itinerary.findUnique({
    where: { id },
    include: {
      lead: { include: { owner: { select: { name: true, phone: true } } } },
      days: {
        orderBy: { dayNumber: "asc" },
        include: { services: { orderBy: { sequence: "asc" } } },
      },
      stays: { orderBy: { sequence: "asc" } },
      quotations: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!it) return new NextResponse("Not found", { status: 404 });

  const hotelIds = it.days.map((d) => d.hotelId).filter(Boolean) as string[];
  const hotels = hotelIds.length
    ? await prisma.hotel.findMany({
        where: { id: { in: hotelIds } },
        select: { id: true, name: true },
      })
    : [];
  const hMap = new Map(hotels.map((h) => [h.id, h.name]));

  const [brand, policies, testimonials] = await Promise.all([
    getBrand(),
    getPolicies(),
    prisma.testimonial.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 5,
    }),
  ]);

  // ── Stays ─────────────────────────────────────────────
  let stays: PdfStay[];
  if (it.stays.length > 0) {
    stays = it.stays.map((s) => ({
      sequence: s.sequence,
      hotelName: s.hotelName ?? (s.hotelId ? hMap.get(s.hotelId) ?? null : null),
      destinationName: s.destinationName,
      nights: s.nights,
      nightLabels:
        s.nights > 1
          ? `1st-${s.nights}th Nights`
          : "1st Night",
      checkInLabel: fmtDate(s.checkInDate),
      roomCount: s.roomCount,
      roomType: s.roomType,
      mealPlan: s.mealPlan,
      paxCount: s.paxCount,
      selfBooked: s.selfBooked,
    }));
  } else {
    // Fallback: derive stays from consecutive same-hotel days on the fly.
    const derived: PdfStay[] = [];
    for (const d of it.days) {
      const items: DayItems = safeParse(d.items, {});
      const last = derived[derived.length - 1];
      const hotelName =
        (d.hotelId && hMap.get(d.hotelId)) || items.hotelName || null;
      if (
        last &&
        last.hotelName === hotelName &&
        last.destinationName === (items.destinationName ?? null)
      ) {
        last.nights += 1;
      } else {
        derived.push({
          sequence: derived.length + 1,
          hotelName: hotelName ?? null,
          destinationName: items.destinationName ?? null,
          nights: 1,
          nightLabels: "1st Night",
          checkInLabel: null,
          roomCount: Math.max(
            1,
            Math.ceil((it.lead.paxAdults + it.lead.paxChildren) / 2),
          ),
          roomType: null,
          mealPlan: "Breakfast",
          paxCount:
            it.lead.paxAdults + it.lead.paxChildren + it.lead.paxInfants,
          selfBooked: false,
        });
      }
    }
    stays = derived;
  }

  // ── Manifest ─────────────────────────────────────────
  const manifest = it.days.map((d) => ({
    dayLabel: `${ordinal(d.dayNumber)} Day`,
    dateLabel: fmtDate(d.date) ?? "",
    services: (d.services.length > 0
      ? d.services
      : []
    ).map<PdfService>((s) => ({
      kind: s.kind,
      title: s.title,
      description: s.description ?? null,
      startTime: s.startTime ?? null,
      durationMins: s.durationMins ?? null,
      vehicle: s.vehicle ?? null,
      vendor: s.vendor ?? null,
      serviceClass: s.serviceClass ?? null,
      pax: s.pax ?? null,
    })),
  }));

  // ── Day-wise narrative ───────────────────────────────
  const days: PdfDay[] = it.days.map((d) => {
    const items: DayItems = safeParse(d.items, {});
    const highlights = safeParse<string[]>(d.highlights, []);
    const body = [items.morning, items.afternoon, items.evening]
      .filter(Boolean)
      .join("\n\n");
    return {
      dayNumber: d.dayNumber,
      date: fmtLongDate(d.date) ?? null,
      dayTitle: d.dayTitle,
      destinationName: items.destinationName ?? "",
      hotelName: (d.hotelId && hMap.get(d.hotelId)) || items.hotelName || null,
      estTravelHrs: d.estTravelHrs ?? null,
      narrativeBody: body || d.notes || "Details to follow.",
      highlights,
      noteCallout: d.noteCallout ?? null,
      services: [],
    };
  });

  // ── Inclusions / Exclusions ──────────────────────────
  const inclusions = DEFAULT_INCLUSIONS;
  const exclusions = DEFAULT_EXCLUSIONS;

  // ── Policies (render brand vars) ─────────────────────
  const renderedPolicies = policies.map((p) => ({
    title: p.title,
    body: renderPolicyBody(p.body, { BRAND_LEGAL: brand.legalName }),
  }));

  // ── Testimonials ─────────────────────────────────────
  const testimonialsForPdf: PdfTestimonial[] = testimonials.map((t) => ({
    clientName: t.clientName,
    body: t.body,
    rating: t.rating,
    source: t.source,
  }));

  // ── Trip metadata ────────────────────────────────────
  const totalDays = it.days.length;
  const totalNights = Math.max(0, totalDays - 1);
  const totalPrice = it.quotations[0]?.total ?? it.totalPrice;
  const totalText = formatInr(totalPrice);
  const durationLabel = `${totalNights} Nights / ${totalDays} Days`;
  const paxLabel = [
    it.lead.paxAdults ? `${it.lead.paxAdults} Adult${it.lead.paxAdults === 1 ? "" : "s"}` : "",
    it.lead.paxChildren ? `${it.lead.paxChildren} Children` : "",
    it.lead.paxInfants ? `${it.lead.paxInfants} Infants` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const startDate = fmtDate(it.departureDate) ?? "TBD";
  const endDate = fmtDate(
    it.departureDate
      ? new Date(it.departureDate.getTime() + (totalDays - 1) * 86400000)
      : null,
  ) ?? "TBD";

  const destinationLabel = stays
    .map((s) => s.destinationName)
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i)
    .join(", ") || "—";

  const wayfinder = it.lead.owner
    ? { name: it.lead.owner.name, phone: it.lead.owner.phone ?? brand.phone }
    : brand.defaultWayfinder;

  const props: ItineraryDocProps = {
    brand,
    wayfinder,
    tripId: it.tripId ?? it.id.slice(0, 8).toUpperCase(),
    referenceId: it.referenceId ?? null,
    client: it.lead.contactName,
    paxLabel,
    startDate,
    endDate,
    durationLabel,
    destinationLabel,
    totalText,
    totalExGstText: `${totalText} (excluding GST)`,
    stays,
    manifest,
    days,
    inclusions,
    exclusions,
    policies: renderedPolicies,
    testimonials: testimonialsForPdf,
  };

  const buf = await renderToBuffer(ItineraryDoc(props));

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${(it.title ?? "itinerary").replace(/[^a-z0-9]+/gi, "-")}-${it.tripId ?? it.id}.pdf"`,
    },
  });
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function formatInr(n: number) {
  return Math.round(n).toLocaleString("en-IN") + " /-";
}
