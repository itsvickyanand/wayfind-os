import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPortalLeadId, tokenLeadId } from "@/lib/portal";
import { OtpGate } from "@/components/portal/otp-gate";
import { PortalApp } from "@/components/portal/portal-app";
import {
  verifyOtpAction,
  submitChangeRequests,
  approveItinerary,
  requestAuthorizeAndSign,
  sendPortalMessage,
  uploadPortalDocument,
  submitNps,
  refineSuggestionAction,
} from "./actions";

// Hard-coded travel notes per Red Letter destination. Updated centrally as
// the catalogue changes. (Bali + Andaman only for now.)
const NOTES: Record<
  string,
  {
    weather: string;
    currency: string;
    voltage: string;
    language: string;
    timezone: string;
    emergency: string;
    customs: string;
  }
> = {
  Bali: {
    weather:
      "Tropical year-round, 25–32 °C. May–Sep is dry season; Dec–Feb sees afternoon showers.",
    currency: "Indonesian Rupiah (IDR). ATMs widely available; INR not accepted.",
    voltage: "230 V, Type C/F European plugs.",
    language: "Bahasa Indonesia + Balinese. English widely spoken in hospitality.",
    timezone: "GMT+8 (WITA). 2h 30m ahead of IST.",
    emergency: "112 (national). Tourist police +62 361 224 111.",
    customs:
      "Modest dress at temples — sarong required at most sites (provided). Photography discouraged during ceremonies.",
  },
  Andaman: {
    weather:
      "27–32 °C. Dry season Oct–May; monsoon Jun–Sep limits boat movement and dive visibility.",
    currency: "Indian Rupee (INR). ATMs limited outside Port Blair — carry cash.",
    voltage: "230 V, Type C/D/M plugs (standard Indian).",
    language: "Hindi, English. Local Bengali / Tamil dialects in some islands.",
    timezone: "GMT+5:30 (IST). Same as mainland India.",
    emergency: "112 (national). Indian Coast Guard +91 1554 for sea emergencies.",
    customs:
      "Photography of indigenous communities prohibited. Some islands closed to non-residents — your curator manages permits.",
  },
};

function safeParseArray(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function destinationNotesFor(names: string[]) {
  return names
    .map((name) => ({ name, ...(NOTES[name] ?? null) }))
    .filter((n): n is { name: string } & (typeof NOTES)[string] =>
      Boolean((NOTES as Record<string, unknown>)[n.name]),
    );
}

export default async function PortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const tokLead = await tokenLeadId(token);
  if (!tokLead) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-zinc-600">
        This portal link is invalid or has expired. Please contact your travel
        consultant.
      </div>
    );
  }

  const cookieLead = await getPortalLeadId();
  const verified = cookieLead === tokLead;

  if (!verified) {
    return <OtpGate token={token} action={verifyOtpAction} />;
  }

  const lead = await prisma.lead.findUnique({
    where: { id: tokLead },
    include: {
      owner: { select: { name: true, email: true, phone: true } },
      itineraries: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { days: { orderBy: { dayNumber: "asc" } } },
      },
      quotations: { orderBy: { createdAt: "desc" }, take: 1 },
      documents: { orderBy: { createdAt: "desc" } },
      messages: { orderBy: { createdAt: "asc" } },
      bookings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          supplierBookings: { orderBy: { fromDate: "asc" } },
        },
      },
      travellers: {
        orderBy: [
          { isPrimary: "desc" },
          { type: "asc" },
          { firstName: "asc" },
        ],
      },
    },
  });
  if (!lead) notFound();

  // Latest completed signing envelope for this lead — drives the
  // "Download signed agreement" CTA on the post-signing banner.
  const signedEnvelope = await prisma.signingEnvelope.findFirst({
    where: {
      leadId: lead.id,
      status: "completed",
      signedPdfUrl: { not: null },
    },
    orderBy: { completedAt: "desc" },
    select: { signedPdfUrl: true },
  });

  const itinerary = lead.itineraries[0] ?? null;
  if (!itinerary) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-zinc-600">
        Welcome, {lead.contactName}. Your consultant is still preparing your
        itinerary. Please check back soon.
      </div>
    );
  }

  const destIds: string[] = itinerary.destinationIds
    ? JSON.parse(itinerary.destinationIds)
    : [];
  // Scope the masters to ONLY this trip's destinations. Otherwise a client
  // headed to Andaman would see Bali hotels & activities in the refinements
  // picker (and vice versa).
  const scopedDestIds = Array.from(
    new Set([
      ...destIds,
      ...itinerary.days
        .map((d) => d.destinationId)
        .filter((v): v is string => Boolean(v)),
    ]),
  );
  const scopeFilter = scopedDestIds.length > 0
    ? { destinationId: { in: scopedDestIds } }
    : {};
  const [hotels, activities, rule, destType] = await Promise.all([
    prisma.hotel.findMany({
      where: { deletedAt: null, status: "active", ...scopeFilter },
      select: {
        id: true,
        name: true,
        destinationId: true,
        starRating: true,
        contractedRate: true,
        amenities: true,
        roomTypes: true,
        imageUrls: true,
      },
    }),
    prisma.activity.findMany({
      where: { deletedAt: null, status: "active", ...scopeFilter },
      select: {
        id: true,
        name: true,
        destinationId: true,
        priceAdult: true,
        priceChild: true,
        description: true,
        duration: true,
        imageUrls: true,
      },
    }),
    prisma.markupRule.findFirst({ where: { deletedAt: null } }),
    prisma.destination.findFirst({ where: { id: { in: destIds } } }),
  ]);

  const dayDestIds = Array.from(
    new Set(itinerary.days.map((d) => d.destinationId).filter(Boolean) as string[]),
  );
  const destinationRows = await prisma.destination.findMany({
    where: { id: { in: [...new Set([...destIds, ...dayDestIds])] } },
    select: { id: true, name: true, coverUrl: true },
  });
  const destinationCovers: Record<string, { name: string; coverUrl: string | null }> =
    {};
  for (const d of destinationRows) {
    destinationCovers[d.id] = { name: d.name, coverUrl: d.coverUrl };
  }

  // Weather forecast per day. We bucket the days by destination so each
  // destination only gets one Open-Meteo call (Open-Meteo doesn't charge
  // and has a 5min cache, but minimising calls keeps the page render fast).
  const { forecastForDates, tripDates } = await import("@/lib/weather");
  const dayDates = tripDates(itinerary.departureDate, itinerary.days.length);
  const forecastByDay: Record<
    number,
    Awaited<ReturnType<typeof forecastForDates>> extends (infer T)[] | null
      ? T
      : never
  > = {};
  if (dayDates.length && itinerary.departureDate) {
    // Group day numbers by destination name (fall back to first scoped dest).
    const byDest = new Map<string, number[]>();
    for (let i = 0; i < itinerary.days.length; i++) {
      const d = itinerary.days[i];
      const destId = d.destinationId ?? destIds[0] ?? null;
      const destName = destId
        ? destinationCovers[destId]?.name
        : destinationRows[0]?.name;
      if (!destName) continue;
      if (!byDest.has(destName)) byDest.set(destName, []);
      byDest.get(destName)!.push(i); // index into dayDates
    }
    await Promise.all(
      Array.from(byDest.entries()).map(async ([destName, idxs]) => {
        const datesForDest = idxs.map((i) => dayDates[i]);
        const fc = await forecastForDates(destName, datesForDest);
        if (!fc) return;
        // Open-Meteo returns one row per day in `datesForDest` order; map
        // back to our day numbers (dayNumber = index + 1).
        for (let i = 0; i < idxs.length; i++) {
          const dayNumber = itinerary.days[idxs[i]].dayNumber;
          if (fc[i]) forecastByDay[dayNumber] = fc[i];
        }
      }),
    );
  }

  const isIntl = destType?.type === "international";
  const intlRule = await prisma.markupRule.findFirst({
    where: { category: isIntl ? "international" : "domestic", deletedAt: null },
  });
  const pricing = intlRule ?? rule;

  return (
    <PortalApp
      token={token}
      lead={{
        name: lead.contactName,
        adults: lead.paxAdults,
        children: lead.paxChildren,
        infants: lead.paxInfants,
      }}
      itinerary={{
        id: itinerary.id,
        title: itinerary.title ?? "Your Itinerary",
        subtitle: itinerary.subtitle ?? "",
        narrative: itinerary.narrative ?? "",
        version: itinerary.version,
        status: itinerary.status,
        totalPrice: itinerary.totalPrice,
        signatureMoments: safeParseArray(itinerary.signatureMoments) as Array<{
          stay: string;
          moment: string;
          why: string;
        }>,
        preDepartureChecklist: safeParseArray(
          itinerary.preDepartureChecklist,
        ) as string[],
        alternates: safeParseArray(itinerary.alternates) as Array<{
          dayNumber: number;
          swap: string;
          reason: string;
        }>,
        flightSuggestions: safeParseArray(itinerary.flightSuggestions) as Array<{
          leg: string;
          carrier: string;
          flightNumber: string;
          depart: string;
          arrive: string;
          durationHrs?: number;
          note?: string;
        }>,
        days: itinerary.days.map((d) => {
          let items: {
            activityIds?: string[];
            morning?: string;
            afternoon?: string;
            evening?: string;
            meals?: string;
            hotelName?: string;
            destinationName?: string;
            pacingTag?: string;
            restaurantSuggestions?: Array<{
              name: string;
              subArea: string;
              cuisine: string;
              why: string;
              reservationNote?: string;
            }>;
            externalSuggestions?: Array<{
              type: string;
              name: string;
              subArea?: string;
              why: string;
            }>;
          } = {};
          try {
            items = d.items ? JSON.parse(d.items) : {};
          } catch {}
          return {
            id: d.id,
            dayNumber: d.dayNumber,
            dayTitle: d.dayTitle ?? "",
            destinationId: d.destinationId,
            destinationName: items.destinationName ?? "",
            hotelId: d.hotelId,
            activityIds: items.activityIds ?? [],
            morning: items.morning ?? "",
            afternoon: items.afternoon ?? "",
            evening: items.evening ?? "",
            meals: items.meals ?? "",
            notes: d.notes ?? "",
            pacingTag: items.pacingTag ?? "",
            restaurantSuggestions: items.restaurantSuggestions ?? [],
            externalSuggestions: items.externalSuggestions ?? [],
          };
        }),
      }}
      masters={{
        hotels,
        activities,
        markupPercent: pricing?.markupPercent ?? 15,
        gstRate: pricing?.gstRate ?? 5,
        multiplier: pricing?.seasonalMultiplier ?? 1,
      }}
      quotationTotal={lead.quotations[0]?.total ?? itinerary.totalPrice}
      documents={lead.documents.map((d) => ({
        id: d.id,
        name: d.name,
        type: d.type,
        url: d.url,
        source: d.source,
      }))}
      messages={lead.messages.map((m) => ({
        id: m.id,
        sender: m.sender,
        body: m.body,
        at: m.createdAt.toISOString(),
      }))}
      approved={
        itinerary.status === "approved" || lead.bookings.length > 0
      }
      signedPdfUrl={signedEnvelope?.signedPdfUrl ?? null}
      forecastByDay={forecastByDay}
      refineSuggestion={refineSuggestionAction}
      submitChanges={submitChangeRequests}
      approve={approveItinerary}
      authorizeAndSign={requestAuthorizeAndSign}
      sendMessage={sendPortalMessage}
      uploadDoc={uploadPortalDocument}
      destinationCovers={destinationCovers}
      consultant={
        lead.owner
          ? {
              name: lead.owner.name,
              email: lead.owner.email,
              phone: lead.owner.phone,
            }
          : null
      }
      booking={
        lead.bookings[0]
          ? {
              id: lead.bookings[0].id,
              npsRating: lead.bookings[0].npsRating,
              status: lead.bookings[0].status,
              departureDate:
                lead.bookings[0].departureDate?.toISOString() ?? null,
              returnDate:
                lead.bookings[0].returnDate?.toISOString() ?? null,
            }
          : null
      }
      supplierBookings={
        lead.bookings[0]?.supplierBookings.map((s) => ({
          id: s.id,
          service: s.service,
          supplierName: s.supplierName,
          confirmationNumber: s.confirmationNumber,
          status: s.status,
          fromDate: s.fromDate?.toISOString() ?? null,
          toDate: s.toDate?.toISOString() ?? null,
          contactPerson: s.contactPerson,
          contactPhone: s.contactPhone,
        })) ?? []
      }
      travellers={lead.travellers.map((t) => ({
        firstName: t.firstName,
        lastName: t.lastName,
        type: t.type,
        passportNumber: t.passportNumber,
        passportExpiry: t.passportExpiry?.toISOString() ?? null,
      }))}
      destinationNotes={destinationNotesFor(
        Array.from(
          new Set(
            itinerary.days
              .map((d) => destinationCovers[d.destinationId ?? ""]?.name)
              .filter(Boolean) as string[],
          ),
        ),
      )}
      submitNps={submitNps}
    />
  );
}
