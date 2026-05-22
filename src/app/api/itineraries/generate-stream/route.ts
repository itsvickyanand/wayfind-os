/**
 * SSE endpoint for AI itinerary generation.
 *
 * Streams Server-Sent Events as the pipeline progresses:
 *   - phase  : { name, detail? }
 *   - issues : { count, errors }
 *   - result : { itineraryId, redirectTo }
 *   - error  : { message }
 *
 * The client connects via fetch() and reads from a ReadableStream — this is
 * a real stream, not the fake-timer approximation in the original form
 * flow. Wall time is identical (the heavy lift is still Claude), but the
 * user sees the pipeline advancing instead of staring at a spinner.
 *
 * Why not Next.js streaming Server Actions: this code path needs to
 * survive long generations (up to 5 minutes) and dev-mode HMR resets;
 * a route handler with a ReadableStream is the most reliable primitive
 * available today.
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { generateItinerary, AINotConfiguredError } from "@/lib/ai";
import { validateItinerary } from "@/lib/ai-validate";
import { nextTripId } from "@/lib/brand";
import { repriceItinerary } from "@/app/(app)/itineraries/actions";

export const runtime = "nodejs";
export const maxDuration = 300;

// Encode a single SSE event. The `event:` line is optional; we keep it
// so clients can listen by event name.
function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: NextRequest) {
  const user = await requirePermission("itinerary.create");

  // Accept either a multipart form (form submission) or JSON. The browser
  // client will use form-encoded for parity with the original <form>.
  const ct = req.headers.get("content-type") ?? "";
  let leadId = "";
  let brief = "";
  let days: number | undefined;
  let departureDate: Date | null = null;
  if (ct.includes("application/json")) {
    const j = (await req.json()) as Record<string, unknown>;
    leadId = String(j.leadId ?? "");
    brief = String(j.brief ?? "").trim();
    days = j.days ? Number(j.days) : undefined;
    const rawDate = j.departureDate ? String(j.departureDate) : "";
    departureDate = rawDate ? new Date(rawDate) : null;
  } else {
    const fd = await req.formData();
    leadId = String(fd.get("leadId") ?? "");
    brief = String(fd.get("brief") ?? "").trim();
    const d = fd.get("days");
    days = d ? Number(d) : undefined;
    const rawDate = String(fd.get("departureDate") ?? "").trim();
    departureDate = rawDate ? new Date(rawDate) : null;
  }
  if (!leadId || !brief) {
    return new Response("Lead and brief are required", { status: 400 });
  }

  // When the browser closes/refreshes mid-stream, Next aborts req.signal.
  // We propagate it everywhere — most importantly to the Anthropic SDK —
  // so a refresh actually cancels the in-flight Claude call and stops
  // consuming the org's per-minute token budget. Without this the SDK
  // happily streams to completion long after the client is gone.
  const abortSignal = req.signal;
  const isAborted = () => abortSignal.aborted;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: string, data: unknown) => {
        if (isAborted()) return;
        try {
          controller.enqueue(encoder.encode(sse(event, data)));
        } catch {
          // Client disconnected mid-stream; ignore the queue error.
        }
      };

      // If the client disconnects, abort the controller too so the stream
      // closes cleanly and the Anthropic call (which is wired to the same
      // signal) winds down.
      abortSignal.addEventListener("abort", () => {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });

      // Phase 1 — load lead + traveller context
      emit("phase", {
        name: "context",
        detail: "Loading lead profile and traveller details…",
      });
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        include: {
          travellers: true,
          client: { select: { loyaltyTier: true } },
        },
      });
      if (!lead) {
        emit("error", { message: "Lead not found." });
        controller.close();
        return;
      }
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

      if (isAborted()) {
        controller.close();
        return;
      }

      // Phase 2 — Claude generation (pre-filter runs inside generateItinerary)
      emit("phase", {
        name: "ai",
        detail:
          "Asking Claude to route the brief, then drafting the day-by-day…",
      });
      let gen;
      try {
        gen = await generateItinerary({
          brief,
          days,
          pax: `${pax.adults} adults, ${pax.children} children, ${pax.infants} infants`,
          lead: leadContext,
          travellers: travellerContext,
          departureDate,
          signal: abortSignal,
        });
      } catch (e) {
        // Abort errors (browser refresh / close) just end the stream — don't
        // emit them as failures. AbortError surfaces from the SDK or fetch.
        const errName = (e as { name?: string })?.name;
        if (isAborted() || errName === "AbortError") {
          try {
            controller.close();
          } catch {
            /* already closed */
          }
          return;
        }
        if (e instanceof AINotConfiguredError) {
          emit("error", {
            message:
              "Anthropic API key is not configured. Go to Admin → Settings.",
            code: "ai_not_configured",
          });
          controller.close();
          return;
        }
        const message = e instanceof Error ? e.message : "Unknown AI error";
        const cause = (e as { cause?: { message?: string } })?.cause?.message;
        const full = cause ? `${message} (cause: ${cause})` : message;
        console.error("[generate-stream] ai failed:", e);
        emit("error", { message: full.slice(0, 500) });
        controller.close();
        return;
      }

      if (isAborted()) {
        controller.close();
        return;
      }

      // Phase 3 — validation
      emit("phase", {
        name: "validate",
        detail: "Cross-checking hotels, activities, and timing rules…",
      });
      const report = await validateItinerary(gen, {
        pax,
        budgetRange: lead.budgetRange,
      });
      emit("issues", {
        count: report.issues.length,
        errors: report.issues.filter((i) => i.level === "error").length,
      });

      // Phase 4 — persist
      emit("phase", {
        name: "persist",
        detail: "Saving itinerary, stays, day plans, and services…",
      });
      const tripId = await nextTripId();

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
          validationReport: JSON.stringify({ ...report, retried: 0 }),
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

      const createdStays = await prisma.itineraryStay.findMany({
        where: { itineraryId: itinerary.id },
        orderBy: { sequence: "asc" },
      });
      const stayByHotelKey = new Map<string, string>();
      for (let i = 0; i < createdStays.length; i++) {
        const draft = stayDrafts[i];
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

      // Phase 5 — pricing
      emit("phase", {
        name: "pricing",
        detail: "Applying markup, season multiplier, and child age bands…",
      });
      await repriceItinerary(itinerary.id);

      // Phase 6 — lead stage + audit
      emit("phase", {
        name: "finalise",
        detail: "Advancing the CRM stage and recording the audit log…",
      });
      await prisma.lead.update({
        where: { id: leadId },
        data: { stage: "itinerary_shared" },
      });
      await audit(user.id, "itinerary.create_ai", "Itinerary", itinerary.id, {
        retried: 0,
        issues: report.issues.length,
      });

      emit("result", {
        itineraryId: itinerary.id,
        redirectTo: `/itineraries/${itinerary.id}`,
        passed: report.passed,
        issues: report.issues.length,
      });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // disable proxy buffering (Vercel + nginx)
    },
  });
}
