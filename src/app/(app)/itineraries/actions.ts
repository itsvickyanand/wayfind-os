"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { generateItinerary, AINotConfiguredError } from "@/lib/ai";
import { validateItinerary } from "@/lib/ai-validate";
import { priceItinerary, type ItineraryDayInput } from "@/lib/pricing";
import { setToast } from "@/lib/toast";
import { nextTripId } from "@/lib/brand";

async function destType(destinationIds: string[]) {
  if (destinationIds.length === 0) return "domestic" as const;
  const d = await prisma.destination.findFirst({
    where: { id: { in: destinationIds } },
  });
  return (d?.type === "international" ? "international" : "domestic") as
    | "domestic"
    | "international";
}

export async function repriceItinerary(itineraryId: string) {
  const it = await prisma.itinerary.findUnique({
    where: { id: itineraryId },
    include: { days: true, lead: true },
  });
  if (!it) return;
  const dayInputs: ItineraryDayInput[] = it.days.map((d) => {
    let items: { hotelId?: string; activityIds?: string[] } = {};
    try {
      items = d.items ? JSON.parse(d.items) : {};
    } catch {}
    return { hotelId: d.hotelId, activityIds: items.activityIds ?? [] };
  });
  const destIds: string[] = it.destinationIds
    ? JSON.parse(it.destinationIds)
    : [];
  const price = await priceItinerary(
    dayInputs,
    {
      adults: it.lead.paxAdults,
      children: it.lead.paxChildren,
      infants: it.lead.paxInfants,
    },
    await destType(destIds),
    {
      destinationIds: destIds,
      departureDate: it.departureDate ?? null,
      leadId: it.leadId, // unlocks DOB-based child age bands
    },
  );
  await prisma.itinerary.update({
    where: { id: itineraryId },
    data: {
      totalPrice: price.total,
      markup: price.markup,
      seasonName: price.seasonName,
      seasonMultiplier: price.seasonMultiplier,
    },
  });
}

export async function generateAiItinerary(formData: FormData) {
  const user = await requirePermission("itinerary.create");
  const leadId = String(formData.get("leadId"));
  const brief = String(formData.get("brief") || "").trim();
  const days = Number(formData.get("days")) || undefined;
  const departureDateRaw = String(formData.get("departureDate") || "").trim();
  const departureDate = departureDateRaw ? new Date(departureDateRaw) : null;
  if (!leadId || !brief) throw new Error("Lead and brief are required");

  // Build the rich client context the AI v2 prompt expects.
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      travellers: true,
      client: { select: { loyaltyTier: true } },
    },
  });
  if (!lead) throw new Error("Lead not found");
  const pax = {
    adults: lead.paxAdults ?? 2,
    children: lead.paxChildren ?? 0,
    infants: lead.paxInfants ?? 0,
  };
  const leadContext = {
    contactName: lead.contactName,
    email: lead.email,
    phone: lead.phone,
    city: lead.city,
    destinationInterest: lead.destinationInterest,
    travelDates: lead.travelDates,
    paxAdults: pax.adults,
    paxChildren: pax.children,
    paxInfants: pax.infants,
    budgetRange: lead.budgetRange,
    accommodationPref: lead.accommodationPref,
    specialRequirements: lead.specialRequirements,
    notes: lead.notes,
    loyaltyTier: lead.client?.loyaltyTier ?? null,
  };
  const travellerContext = lead.travellers.map((t) => ({
    firstName: t.firstName,
    lastName: t.lastName,
    type: t.type,
    dateOfBirth: t.dateOfBirth,
    dietary: t.dietary,
    allergies: t.allergies,
    specialOccasion: t.specialOccasion,
    specialRequirements: t.specialRequirements,
  }));

  // First attempt
  let gen;
  try {
    gen = await generateItinerary({
      brief,
      days,
      pax: `${pax.adults} adults, ${pax.children} children, ${pax.infants} infants`,
      lead: leadContext,
      travellers: travellerContext,
      departureDate,
    });
  } catch (e) {
    if (e instanceof AINotConfiguredError) {
      redirect("/admin/settings?ai=missing");
    }
    // Surface the underlying Anthropic error to the curator instead of crashing
    // the request. Common causes: rate limit, schema validation rejection,
    // model token limit, network error.
    const message =
      e instanceof Error ? e.message : "Unknown AI generation error";
    // Pull e.cause if present (Node's fetch buries the real reason there)
    const cause = (e as { cause?: { message?: string } })?.cause?.message;
    const full = cause ? `${message} (cause: ${cause})` : message;
    console.error("[generateAiItinerary] failed:", e);
    await setToast(
      `AI generation failed: ${full.slice(0, 500)}`,
      "warning",
    );
    redirect("/itineraries/new");
  }

  // Single-pass validation only. Auto-retry on errors was hanging in prod
  // (Anthropic SDK had no upper-bound on retry calls, blowing the 300s
  // function ceiling). The validator's findings are surfaced as a card on
  // the staff itinerary detail page; the curator can manually regenerate
  // if the issues are deal-breaking.
  const report = await validateItinerary(gen, {
    pax,
    budgetRange: lead.budgetRange,
  });
  const retried = 0;

  const tripId = await nextTripId();

  // Derive stays from consecutive same-hotel days.
  type StayDraft = {
    sequence: number;
    hotelId: string | null;
    hotelName: string | null;
    destinationName: string | null;
    nights: number;
    dayNumbers: number[];
  };
  const stayDrafts: StayDraft[] = [];
  for (const d of gen.days) {
    const last = stayDrafts[stayDrafts.length - 1];
    if (last && (last.hotelId ?? null) === (d.hotelId ?? null)) {
      last.nights += 1;
      last.dayNumbers.push(d.dayNumber);
    } else {
      stayDrafts.push({
        sequence: stayDrafts.length + 1,
        hotelId: d.hotelId ?? null,
        hotelName: d.hotelName ?? null,
        destinationName: d.destinationName ?? null,
        nights: 1,
        dayNumbers: [d.dayNumber],
      });
    }
  }

  const itinerary = await prisma.itinerary.create({
    data: {
      leadId,
      tripId,
      createdById: user.id,
      title: gen.title,
      subtitle: gen.subtitle || null,
      narrative: gen.narrative || null,
      status: "draft",
      brief,
      departureDate: departureDate ?? undefined,
      destinationIds: JSON.stringify(gen.destinationIds),
      signatureMoments: JSON.stringify(gen.signatureMoments),
      preDepartureChecklist: JSON.stringify(gen.preDepartureChecklist),
      assumptions: JSON.stringify(gen.assumptions),
      clarifyingQuestions: JSON.stringify(gen.clarifyingQuestions),
      alternates: JSON.stringify(gen.alternates),
      flightSuggestions: JSON.stringify(gen.flightSuggestions),
      validationReport: JSON.stringify({ ...report, retried }),
      stays: {
        create: stayDrafts.map((s) => ({
          sequence: s.sequence,
          hotelId: s.hotelId ?? undefined,
          hotelName: s.hotelName ?? undefined,
          destinationName: s.destinationName ?? undefined,
          nights: s.nights,
          roomCount: Math.max(
            1,
            Math.ceil((pax.adults + pax.children) / 2),
          ),
          mealPlan: "Breakfast",
          paxCount: pax.adults + pax.children + pax.infants,
          selfBooked: false,
        })),
      },
    },
  });

  // Re-link days to stays + create days with services.
  // Have to do this in a second pass so stay IDs exist.
  const createdStays = await prisma.itineraryStay.findMany({
    where: { itineraryId: itinerary.id },
    orderBy: { sequence: "asc" },
  });
  const stayByHotelKey = new Map<string, string>();
  for (let i = 0; i < createdStays.length; i++) {
    const draft = stayDrafts[i];
    // Map every dayNumber in this stay to the stay id.
    for (const dn of draft.dayNumbers) {
      stayByHotelKey.set(String(dn), createdStays[i].id);
    }
  }

  for (const d of gen.days) {
    const stayId = stayByHotelKey.get(String(d.dayNumber)) ?? null;
    await prisma.itineraryDay.create({
      data: {
        itineraryId: itinerary.id,
        stayId,
        dayNumber: d.dayNumber,
        dayTitle: d.dayTitle || null,
        destinationId: d.destinationId,
        hotelId: d.hotelId,
        highlights: JSON.stringify(d.highlights ?? []),
        noteCallout: d.noteCallout ?? null,
        estTravelHrs: d.estTravelHrs ?? null,
        items: JSON.stringify({
          activityIds: d.activityIds,
          morning: d.morning,
          afternoon: d.afternoon,
          evening: d.evening,
          meals: d.meals,
          hotelName: d.hotelName,
          destinationName: d.destinationName,
          pacingTag: d.pacingTag,
          restaurantSuggestions: d.restaurantSuggestions,
          externalSuggestions: d.externalSuggestions,
          // Flight ↔ day sync fields (set only on arrival / departure days)
          arrivalLocalTime: d.arrivalLocalTime,
          arrivalAirport: d.arrivalAirport,
          departureLocalTime: d.departureLocalTime,
          departureAirport: d.departureAirport,
        }),
        notes: d.notes,
        services: {
          create: (d.services ?? []).map((s, idx) => ({
            sequence: idx + 1,
            kind: s.kind,
            title: s.title,
            description: s.description ?? null,
            startTime: s.startTime ?? null,
            durationMins: s.durationMins ?? null,
            fromLocation: s.fromLocation ?? null,
            toLocation: s.toLocation ?? null,
            vehicle: s.vehicle ?? null,
            vendor: s.vendor ?? null,
            serviceClass: s.serviceClass ?? null,
            pax: s.pax ?? null,
            hotelId: s.hotelId ?? null,
            activityId: s.activityId ?? null,
            notes: s.notes ?? null,
          })),
        },
      },
    });
  }

  await repriceItinerary(itinerary.id);
  await prisma.lead.update({
    where: { id: leadId },
    data: { stage: "itinerary_shared" },
  });
  await audit(user.id, "itinerary.create_ai", "Itinerary", itinerary.id, {
    retried,
    issues: report.issues.length,
  });
  const warningsOnly = report.issues.filter((i) => i.level === "warning");
  await setToast(
    report.passed
      ? warningsOnly.length
        ? `AI itinerary generated · ${warningsOnly.length} curator note${warningsOnly.length === 1 ? "" : "s"}`
        : "AI itinerary generated"
      : `AI itinerary generated with ${report.issues.length} issue${report.issues.length === 1 ? "" : "s"} — review before sharing`,
    report.passed ? "success" : "warning",
  );
  redirect(`/itineraries/${itinerary.id}`);
}

export async function createManualItinerary(formData: FormData) {
  const user = await requirePermission("itinerary.create");
  const leadId = String(formData.get("leadId"));
  const title = String(formData.get("title") || "New Itinerary");
  const destinationId = String(formData.get("destinationId") || "");
  const dayCount = Math.max(1, Number(formData.get("dayCount")) || 3);
  if (!leadId) throw new Error("Lead required");

  const itinerary = await prisma.itinerary.create({
    data: {
      leadId,
      createdById: user.id,
      title,
      status: "draft",
      destinationIds: JSON.stringify(destinationId ? [destinationId] : []),
      days: {
        create: Array.from({ length: dayCount }, (_, i) => ({
          dayNumber: i + 1,
          destinationId: destinationId || null,
          items: JSON.stringify({ activityIds: [] }),
        })),
      },
    },
  });
  await audit(user.id, "itinerary.create_manual", "Itinerary", itinerary.id);
  redirect(`/itineraries/${itinerary.id}`);
}

export async function updateDay(
  itineraryId: string,
  dayId: string,
  formData: FormData,
) {
  await requirePermission("itinerary.edit");
  const hotelId = String(formData.get("hotelId") || "") || null;
  const activityIds = formData.getAll("activityIds").map(String).filter(Boolean);
  const existing = await prisma.itineraryDay.findUnique({
    where: { id: dayId },
  });
  let items: Record<string, unknown> = {};
  try {
    items = existing?.items ? JSON.parse(existing.items) : {};
  } catch {}
  items.activityIds = activityIds;
  items.morning = String(formData.get("morning") || items.morning || "");
  items.afternoon = String(formData.get("afternoon") || items.afternoon || "");
  items.evening = String(formData.get("evening") || items.evening || "");
  items.meals = String(formData.get("meals") || items.meals || "");

  await prisma.itineraryDay.update({
    where: { id: dayId },
    data: {
      hotelId,
      notes: String(formData.get("notes") || ""),
      items: JSON.stringify(items),
    },
  });
  await repriceItinerary(itineraryId);
  await setToast("Day saved");
  revalidatePath(`/itineraries/${itineraryId}`);
}

export async function setItineraryDeparture(
  itineraryId: string,
  formData: FormData,
) {
  const user = await requirePermission("itinerary.edit");
  const dep = String(formData.get("departureDate") || "");
  await prisma.itinerary.update({
    where: { id: itineraryId },
    data: { departureDate: dep ? new Date(dep) : null },
  });
  await repriceItinerary(itineraryId);
  await audit(user.id, "itinerary.departure", "Itinerary", itineraryId, {
    dep,
  });
  await setToast(dep ? "Departure date set — pricing refreshed" : "Departure cleared");
  revalidatePath(`/itineraries/${itineraryId}`);
}

export async function setItineraryStatus(
  itineraryId: string,
  status: string,
) {
  const user = await requirePermission("itinerary.edit");
  await prisma.itinerary.update({
    where: { id: itineraryId },
    data: { status },
  });
  await audit(user.id, "itinerary.status", "Itinerary", itineraryId, {
    status,
  });
  revalidatePath(`/itineraries/${itineraryId}`);
}

export async function newItineraryVersion(itineraryId: string) {
  const user = await requirePermission("itinerary.edit");
  const src = await prisma.itinerary.findUnique({
    where: { id: itineraryId },
    include: { days: true },
  });
  if (!src) throw new Error("Not found");
  const clone = await prisma.itinerary.create({
    data: {
      leadId: src.leadId,
      createdById: user.id,
      title: src.title,
      status: "draft",
      brief: src.brief,
      version: src.version + 1,
      destinationIds: src.destinationIds,
      totalPrice: src.totalPrice,
      markup: src.markup,
      days: {
        create: src.days.map((d) => ({
          dayNumber: d.dayNumber,
          date: d.date,
          destinationId: d.destinationId,
          hotelId: d.hotelId,
          items: d.items,
          notes: d.notes,
        })),
      },
    },
  });
  await audit(user.id, "itinerary.new_version", "Itinerary", clone.id, {
    from: itineraryId,
  });
  redirect(`/itineraries/${clone.id}`);
}
